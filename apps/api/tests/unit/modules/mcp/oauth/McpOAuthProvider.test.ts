import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { InvalidGrantError, InvalidTokenError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { fakeIdentityRepositories } from "@tests/support/fake-ports";
import { fakeMcpOAuthRepository } from "@tests/support/fake-mcp-oauth";
import { McpOAuthProvider } from "@/modules/mcp/oauth/McpOAuthProvider";
import { newSessionToken, hashSessionToken } from "@/modules/identity/session/session-token";
import { SESSION_COOKIE } from "@/modules/identity/session/session.constants";
import type { OAuthClientInformationFull } from "@modelcontextprotocol/sdk/shared/auth.js";

const clock = () => new Date("2026-12-07T10:00:00Z");
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";

async function setup(options: { signedIn?: "github" | "anonymous" } = {}) {
  const store = fakeMcpOAuthRepository();
  const identity = fakeIdentityRepositories(clock);
  const userId = randomUUID();
  let sessionCookie: string | undefined;
  if (options.signedIn) {
    if (options.signedIn === "github") await identity.identitiesRepository.attach(userId, "github", `gh-${userId}`);
    sessionCookie = newSessionToken();
    await identity.sessionsRepository.create(userId, hashSessionToken(sessionCookie), clock());
  }
  const provider = new McpOAuthProvider(store, identity.sessionsRepository, identity.identitiesRepository, clock);
  const client = { client_id: randomUUID(), redirect_uris: [REDIRECT] } as OAuthClientInformationFull;
  await provider.clientsStore.registerClient?.({ redirect_uris: [REDIRECT] } as never);
  return { store, provider, userId, sessionCookie, client };
}

function redirectTarget(res: unknown): string {
  return (res as { redirect: ReturnType<typeof vi.fn> }).redirect.mock.calls[0][1] as string;
}

function response(cookie: string | undefined) {
  return { req: { headers: { cookie: cookie ? `${SESSION_COOKIE}=${cookie}` : undefined }, originalUrl: "/authorize?client_id=x" }, redirect: vi.fn() } as never;
}

describe("McpOAuthProvider authorize", () => {
  it("sends a signed-out browser to the login chooser, never a code", async () => {
    const { provider, client, store } = await setup();
    const res = response(undefined);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT, state: "s" }, res as never);
    expect((res as unknown as { redirect: ReturnType<typeof vi.fn> }).redirect).toHaveBeenCalledWith(302, "/mcp/login?returnTo=%2Fauthorize%3Fclient_id%3Dx");
    expect(store.codes.size).toBe(0);
  });

  it("refuses a session that has no GitHub or Google identity", async () => {
    const { provider, client, store, sessionCookie } = await setup({ signedIn: "anonymous" });
    const res = response(sessionCookie);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT }, res as never);
    expect((res as unknown as { redirect: ReturnType<typeof vi.fn> }).redirect.mock.calls[0][1]).toMatch(/^\/mcp\/login/);
    expect(store.codes.size).toBe(0);
  });

  it("asks a signed-in user without a grant to consent, and issues no code", async () => {
    const { provider, client, store, sessionCookie } = await setup({ signedIn: "github" });
    const res = response(sessionCookie);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT }, res as never);
    expect(redirectTarget(res)).toBe("/mcp/consent?client_id=x");
    expect(store.codes.size).toBe(0);
  });

  it("issues a code for a signed-in user who already granted the client", async () => {
    const { provider, client, store, sessionCookie, userId } = await setup({ signedIn: "github" });
    await store.saveGrant(userId, client.client_id);
    const res = response(sessionCookie);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT, state: "s1" }, res as never);
    const location = (res as unknown as { redirect: ReturnType<typeof vi.fn> }).redirect.mock.calls[0][1] as string;
    expect(location.startsWith(REDIRECT)).toBe(true);
    expect(new URL(location).searchParams.get("state")).toBe("s1");
    expect(store.codes.size).toBe(1);
  });
});

describe("McpOAuthProvider tokens", () => {
  it("exchanges a code once and verifies the access token for the user", async () => {
    const { provider, client, sessionCookie, userId, store } = await setup({ signedIn: "github" });
    await store.saveGrant(userId, client.client_id);
    const res = response(sessionCookie);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT }, res as never);
    const code = new URL(redirectTarget(res)).searchParams.get("code") as string;
    const tokens = await provider.exchangeAuthorizationCode(client, code, "verifier", REDIRECT);
    expect(tokens.token_type).toBe("Bearer");
    const info = await provider.verifyAccessToken(tokens.access_token);
    expect(info.extra?.userId).toBe(userId);
    await expect(provider.exchangeAuthorizationCode(client, code, "verifier", REDIRECT)).rejects.toBeInstanceOf(InvalidGrantError);
  });

  it("rotates refresh tokens and revokes the family when an old one is reused", async () => {
    const { provider, client, sessionCookie, userId, store } = await setup({ signedIn: "github" });
    await store.saveGrant(userId, client.client_id);
    const res = response(sessionCookie);
    await provider.authorize(client, { codeChallenge: "c", redirectUri: REDIRECT }, res as never);
    const code = new URL(redirectTarget(res)).searchParams.get("code") as string;
    const first = await provider.exchangeAuthorizationCode(client, code, "verifier", REDIRECT);
    const second = await provider.exchangeRefreshToken(client, first.refresh_token as string);
    await expect(provider.exchangeRefreshToken(client, first.refresh_token as string)).rejects.toBeInstanceOf(InvalidGrantError);
    await expect(provider.verifyAccessToken(second.access_token)).rejects.toBeInstanceOf(InvalidTokenError);
  });

  it("refuses an unknown access token", async () => {
    const { provider } = await setup({ signedIn: "github" });
    await expect(provider.verifyAccessToken("agri_at_unknown")).rejects.toBeInstanceOf(InvalidTokenError);
  });
});
