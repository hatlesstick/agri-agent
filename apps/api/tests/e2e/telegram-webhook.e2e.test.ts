import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { INNGEST_CLIENT } from "@/common/inngest";
import { testApp } from "@tests/support/create-test-app";

const SECRET = "s".repeat(40);
const UPDATE = { update_id: 100, message: { message_id: 7, chat: { id: 555, type: "private" }, from: { id: 555 }, text: "Привіт" } };

describe("POST /telegram/webhook", () => {
  let app: NestExpressApplication;

  afterEach(async () => {
    await app.close();
  });

  it("is not found when the bot is not configured", async () => {
    app = await testApp();
    const res = await request(app.getHttpServer()).post("/telegram/webhook").send(UPDATE);
    expect(res.status).toBe(404);
  });

  it("rejects a request without the right secret", async () => {
    app = await testApp([], { TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_WEBHOOK_SECRET: SECRET });
    const res = await request(app.getHttpServer()).post("/telegram/webhook").set("x-telegram-bot-api-secret-token", "wrong").send(UPDATE);
    expect(res.status).toBe(403);
  });

  it("queues a private text message as one Inngest event with a stable id", async () => {
    app = await testApp([], { TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_WEBHOOK_SECRET: SECRET });
    const send = vi.spyOn(app.get(INNGEST_CLIENT), "send").mockResolvedValue({ ids: [] } as never);
    const res = await request(app.getHttpServer()).post("/telegram/webhook").set("x-telegram-bot-api-secret-token", SECRET).send(UPDATE);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, outcome: "queued" });
    expect(send).toHaveBeenCalledWith({
      id: "tg-100",
      name: "telegram/message.received",
      data: { updateId: 100, chatId: 555, fromId: 555, messageId: 7, text: "Привіт", location: null },
    });
  });

  it("acknowledges an update it does not handle without queuing anything", async () => {
    app = await testApp([], { TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_WEBHOOK_SECRET: SECRET });
    const send = vi.spyOn(app.get(INNGEST_CLIENT), "send").mockResolvedValue({ ids: [] } as never);
    const res = await request(app.getHttpServer()).post("/telegram/webhook").set("x-telegram-bot-api-secret-token", SECRET).send({ update_id: 1 });
    expect(res.body).toEqual({ ok: true, outcome: "ignored" });
    expect(send).not.toHaveBeenCalled();
  });
});
