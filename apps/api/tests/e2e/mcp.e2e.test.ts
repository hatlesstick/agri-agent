import { randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { testApp } from "@tests/support/create-test-app";
import { fakeMcpOAuthRepository } from "@tests/support/fake-mcp-oauth";
import { MCP_OAUTH_REPOSITORY } from "@/modules/identity/mcp-oauth/mcp-oauth.tokens";
import { McpKeysService } from "@/modules/identity";

const INITIALIZE = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test-client", version: "1" } },
};

const ACCEPT = "application/json, text/event-stream";

function oauthOverrides() {
  return [{ token: MCP_OAUTH_REPOSITORY, useValue: fakeMcpOAuthRepository() }];
}

describe("POST /mcp", () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("answers 404 while MCP is disabled", async () => {
    app = await testApp(oauthOverrides(), { MCP_ENABLED: "0" });
    const response = await request(app.getHttpServer()).post("/mcp").set("Accept", ACCEPT).send(INITIALIZE);
    expect(response.status).toBe(404);
  });

  it("requires a valid per-user key when enabled", async () => {
    app = await testApp(oauthOverrides(), { MCP_ENABLED: "1" });
    const none = await request(app.getHttpServer()).post("/mcp").set("Accept", ACCEPT).send(INITIALIZE);
    expect(none.status).toBe(401);
    const wrong = await request(app.getHttpServer()).post("/mcp").set("Accept", ACCEPT).set("Authorization", "Bearer agri_mcp_not-issued").send(INITIALIZE);
    expect(wrong.status).toBe(401);
  });

  it("answers initialize for a holder of an issued key", async () => {
    app = await testApp(oauthOverrides(), { MCP_ENABLED: "1" });
    const key = await app.get(McpKeysService).issue(randomUUID());
    const response = await request(app.getHttpServer()).post("/mcp").set("Accept", ACCEPT).set("Authorization", `Bearer ${key}`).send(INITIALIZE);
    expect(response.status).toBe(200);
    expect(response.text).toContain('"name":"agri-agent"');
  });
});
