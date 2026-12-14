import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { testApp } from "@tests/support/create-test-app";

const userMessage = (id: string, text: string) => ({ id, role: "user", parts: [{ type: "text", text }] });

describe("POST /chat with MULTI_AGENT_CHAT", () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    app = await testApp([], { MULTI_AGENT_CHAT: "1" });
  });

  afterEach(async () => {
    await app.close();
  });

  it("streams the graph's final text without tool parts", async () => {
    const response = await request(app.getHttpServer()).post("/chat").send({ messages: [userMessage("u1", "What causes spray drift?")] });

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^text\/event-stream/);
    expect(response.text).toContain('"type":"text-delta"');
    expect(response.text).not.toContain('"toolName"');
    expect(response.text).toContain('"type":"data-agentStatus"');
    expect(response.text).toContain('"stage":"answering"');
  });
});
