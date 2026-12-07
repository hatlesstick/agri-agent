import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { testApp } from "@tests/support/create-test-app";

const INITIALIZE = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test-client", version: "1" } },
};

describe("POST /mcp", () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it("answers 404 while MCP is disabled", async () => {
    app = await testApp([], { MCP_ENABLED: "0" });
    const response = await request(app.getHttpServer()).post("/mcp").set("Accept", "application/json, text/event-stream").send(INITIALIZE);
    expect(response.status).toBe(404);
  });

  it("answers initialize with the server info when enabled", async () => {
    app = await testApp([], { MCP_ENABLED: "1" });
    const response = await request(app.getHttpServer()).post("/mcp").set("Accept", "application/json, text/event-stream").send(INITIALIZE);
    expect(response.status).toBe(200);
    expect(response.text).toContain('"name":"agri-agent"');
  });
});
