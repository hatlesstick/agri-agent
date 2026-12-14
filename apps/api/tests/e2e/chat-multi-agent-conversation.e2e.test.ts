import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DATABASE } from "@/database";
import { cookieValue } from "@tests/support/oauth-stub";
import { testApp } from "@tests/support/create-test-app";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const userMessage = (id: string, text: string) => ({ id, role: "user", parts: [{ type: "text", text }] });

describe("POST /chat with MULTI_AGENT_CHAT in a conversation", () => {
  let test: TestDatabase;
  let app: NestExpressApplication;

  beforeEach(async () => {
    test = await testDatabase();
    await test.reset();
    app = await testApp([{ token: DATABASE, useValue: databaseHandle(test.db) }], { MULTI_AGENT_CHAT: "1" });
  });

  afterEach(async () => {
    await app.close();
    await test.close();
  });

  const http = () => request(app.getHttpServer());

  it("saves the graph's answer to the conversation and reads it back", async () => {
    const session = await http().get("/session");
    const cookie = cookieValue(session.headers["set-cookie"], "__Host-agri_session") ?? "";
    const created = await http().post("/conversations").set("Cookie", cookie);

    const chat = await http()
      .post("/chat")
      .set("Cookie", cookie)
      .send({ conversationId: created.body.id, messages: [userMessage("u1", "What causes spray drift?")] });
    expect(chat.status).toBe(200);

    const stored = await http().get(`/conversations/${created.body.id}/messages`).set("Cookie", cookie);
    expect(stored.body.messages.map((m: { role: string }) => m.role)).toEqual(["user", "assistant"]);
  });
});
