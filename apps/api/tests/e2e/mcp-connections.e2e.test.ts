import { randomUUID } from "node:crypto";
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
const CLIENT = "claude-client";

describe("MCP connections end to end", () => {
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

  async function signedIn(a: NestExpressApplication): Promise<{ cookie: string; userId: string }> {
    const userId = randomUUID();
    await (a.get(IDENTITIES_REPOSITORY) as IdentitiesPort).attach(userId, "github", `gh-${userId}`);
    const token = await a.get(SessionService).rotate(undefined, userId);
    return { cookie: `__Host-agri_session=${token}`, userId };
  }

  it("answers an anonymous visitor with nothing to show", async () => {
    const a = await start();
    const response = await request(a.getHttpServer()).get("/me/mcp");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ clients: [], keyCount: 0 });
  });

  it("lists the connected clients and the key count of the signed-in user only", async () => {
    const a = await start();
    const { cookie, userId } = await signedIn(a);
    store.grants.add(`${userId}:${CLIENT}`);
    store.grants.add(`${randomUUID()}:other-client`);
    const response = await request(a.getHttpServer()).get("/me/mcp").set("Cookie", cookie);
    expect(response.status).toBe(200);
    expect(response.body.clients.map((client: { clientId: string }) => client.clientId)).toEqual([CLIENT]);
    expect(response.body.keyCount).toBe(0);
  });

  it("disconnects a client once, then reports it as not found", async () => {
    const a = await start();
    const { cookie, userId } = await signedIn(a);
    store.grants.add(`${userId}:${CLIENT}`);
    const first = await request(a.getHttpServer()).delete(`/me/mcp/clients/${CLIENT}`).set("Cookie", cookie).set("Origin", ORIGIN);
    expect(first.status).toBe(204);
    expect(store.grants.has(`${userId}:${CLIENT}`)).toBe(false);
    const second = await request(a.getHttpServer()).delete(`/me/mcp/clients/${CLIENT}`).set("Cookie", cookie).set("Origin", ORIGIN);
    expect(second.status).toBe(404);
    expect(second.headers["content-type"]).toContain("application/problem+json");
  });

  it("revokes all MCP keys of the signed-in user", async () => {
    const a = await start();
    const { cookie, userId } = await signedIn(a);
    const identities = a.get(IDENTITIES_REPOSITORY) as IdentitiesPort;
    await identities.attach(userId, "mcp", `key-${randomUUID()}`);
    await identities.attach(userId, "mcp", `key-${randomUUID()}`);
    const response = await request(a.getHttpServer()).delete("/me/mcp/keys").set("Cookie", cookie).set("Origin", ORIGIN);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ revoked: 2 });
    expect(await identities.countProviderIdentities(userId, "mcp")).toBe(0);
  });
});
