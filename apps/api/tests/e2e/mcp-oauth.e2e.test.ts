import { createHash, randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { testApp } from "@tests/support/create-test-app";
import { fakeMcpOAuthRepository } from "@tests/support/fake-mcp-oauth";
import { MCP_OAUTH_REPOSITORY } from "@/modules/identity/mcp-oauth/mcp-oauth.tokens";
import { IDENTITIES_REPOSITORY } from "@/modules/identity";
import { SessionService } from "@/modules/identity/session/SessionService";
import type { IdentitiesPort } from "@/modules/identity/identity.types";

const ORIGIN = "https://example.test";
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";
const VERIFIER = "verifier-abcdefghijklmnopqrstuvwxyz-0123456789";
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url");
const ACCEPT = "application/json, text/event-stream";
const INITIALIZE = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } };

describe("MCP OAuth end to end", () => {
  let app: NestExpressApplication | undefined;
  const store = fakeMcpOAuthRepository();

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function start(): Promise<NestExpressApplication> {
    app = await testApp([{ token: MCP_OAUTH_REPOSITORY, useValue: store }], { MCP_ENABLED: "1", PUBLIC_APP_ORIGIN: ORIGIN });
    return app;
  }

  async function signedInCookie(a: NestExpressApplication): Promise<string> {
    const userId = randomUUID();
    await (a.get(IDENTITIES_REPOSITORY) as IdentitiesPort).attach(userId, "github", `gh-${userId}`);
    const token = await a.get(SessionService).rotate(undefined, userId);
    return `__Host-agri_session=${token}`;
  }

  async function register(a: NestExpressApplication): Promise<string> {
    const response = await request(a.getHttpServer()).post("/register").send({ redirect_uris: [REDIRECT], token_endpoint_auth_method: "none", client_name: "Claude" });
    expect(response.status).toBe(201);
    return response.body.client_id as string;
  }

  function authorizeQuery(clientId: string): string {
    return new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, code_challenge: CHALLENGE, code_challenge_method: "S256", state: "st1" }).toString();
  }

  it("publishes discovery metadata with S256 and the resource metadata", async () => {
    const a = await start();
    const as = await request(a.getHttpServer()).get("/.well-known/oauth-authorization-server");
    expect(as.body.code_challenge_methods_supported).toEqual(["S256"]);
    expect(as.body.authorization_endpoint).toBe(`${ORIGIN}/authorize`);
    const pr = await request(a.getHttpServer()).get("/.well-known/oauth-protected-resource/mcp");
    expect(pr.body.resource).toBe(`${ORIGIN}/mcp`);
  });

  it("answers 401 with the resource metadata pointer on /mcp without a token", async () => {
    const a = await start();
    const response = await request(a.getHttpServer()).post("/mcp").set("Accept", ACCEPT).send(INITIALIZE);
    expect(response.status).toBe(401);
    expect(response.headers["www-authenticate"]).toContain(`${ORIGIN}/.well-known/oauth-protected-resource`);
  });

  it("sends a signed-out browser to the login chooser and a signed-in one to consent first", async () => {
    const a = await start();
    const clientId = await register(a);
    const anonymous = await request(a.getHttpServer()).get(`/authorize?${authorizeQuery(clientId)}`);
    expect(anonymous.status).toBe(302);
    expect(anonymous.headers.location).toMatch(/^\/mcp\/login\?returnTo=/);

    const cookie = await signedInCookie(a);
    const needsConsent = await request(a.getHttpServer()).get(`/authorize?${authorizeQuery(clientId)}`).set("Cookie", cookie);
    expect(needsConsent.headers.location).toMatch(/^\/mcp\/consent\?/);
    expect(store.codes.size).toBe(0);
  });

  it("completes consent, code exchange with PKCE, and a call to /mcp as the user", async () => {
    const a = await start();
    const clientId = await register(a);
    const cookie = await signedInCookie(a);
    const consent = await request(a.getHttpServer()).get(`/mcp/consent?${authorizeQuery(clientId)}`).set("Cookie", cookie);
    expect(consent.status).toBe(200);
    expect(consent.text).toContain("claude.ai");

    const granted = await request(a.getHttpServer()).post("/mcp/consent").set("Cookie", cookie).set("Origin", ORIGIN).type("form").send({ ...Object.fromEntries(new URLSearchParams(authorizeQuery(clientId))), decision: "allow" });
    expect(granted.status).toBe(302);

    const authorized = await request(a.getHttpServer()).get(`/authorize?${authorizeQuery(clientId)}`).set("Cookie", cookie);
    const location = new URL(authorized.headers.location as string);
    expect(`${location.origin}${location.pathname}`).toBe(REDIRECT);
    const code = location.searchParams.get("code") as string;

    const token = await request(a.getHttpServer()).post("/token").type("form").send({ grant_type: "authorization_code", code, code_verifier: VERIFIER, client_id: clientId, redirect_uri: REDIRECT });
    expect(token.status).toBe(200);
    expect(token.body.token_type).toBe("Bearer");

    const mcp = await request(a.getHttpServer()).post("/mcp").set("Accept", ACCEPT).set("Authorization", `Bearer ${token.body.access_token}`).send(INITIALIZE);
    expect(mcp.status).toBe(200);
  });

  it("rejects a reused code and a reused refresh token", async () => {
    const a = await start();
    const clientId = await register(a);
    const cookie = await signedInCookie(a);
    await request(a.getHttpServer()).post("/mcp/consent").set("Cookie", cookie).set("Origin", ORIGIN).type("form").send({ ...Object.fromEntries(new URLSearchParams(authorizeQuery(clientId))), decision: "allow" });
    const authorized = await request(a.getHttpServer()).get(`/authorize?${authorizeQuery(clientId)}`).set("Cookie", cookie);
    const code = new URL(authorized.headers.location as string).searchParams.get("code") as string;
    const first = await request(a.getHttpServer()).post("/token").type("form").send({ grant_type: "authorization_code", code, code_verifier: VERIFIER, client_id: clientId, redirect_uri: REDIRECT });
    expect(first.status).toBe(200);
    const replay = await request(a.getHttpServer()).post("/token").type("form").send({ grant_type: "authorization_code", code, code_verifier: VERIFIER, client_id: clientId, redirect_uri: REDIRECT });
    expect(replay.status).toBe(400);

    const refreshed = await request(a.getHttpServer()).post("/token").type("form").send({ grant_type: "refresh_token", refresh_token: first.body.refresh_token, client_id: clientId });
    expect(refreshed.status).toBe(200);
    const reused = await request(a.getHttpServer()).post("/token").type("form").send({ grant_type: "refresh_token", refresh_token: first.body.refresh_token, client_id: clientId });
    expect(reused.status).toBe(400);
  });

  it("keeps the Origin header on the consent form so the browser sends a same-origin POST", async () => {
    const a = await start();
    const clientId = await register(a);
    const cookie = await signedInCookie(a);
    const consent = await request(a.getHttpServer()).get(`/mcp/consent?${authorizeQuery(clientId)}`).set("Cookie", cookie);
    expect(consent.headers["referrer-policy"]).toBe("same-origin");
  });

  it("refuses consent posted from another origin", async () => {
    const a = await start();
    const clientId = await register(a);
    const cookie = await signedInCookie(a);
    const response = await request(a.getHttpServer()).post("/mcp/consent").set("Cookie", cookie).set("Origin", "https://evil.test").type("form").send({ ...Object.fromEntries(new URLSearchParams(authorizeQuery(clientId))), decision: "allow" });
    expect(response.status).toBe(403);
  });

  it("refuses an unregistered redirect_uri on the consent page", async () => {
    const a = await start();
    const clientId = await register(a);
    const cookie = await signedInCookie(a);
    const query = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: "https://attacker.test/cb", code_challenge: CHALLENGE, code_challenge_method: "S256" });
    const response = await request(a.getHttpServer()).get(`/mcp/consent?${query}`).set("Cookie", cookie);
    expect(response.status).toBe(400);
  });
});
