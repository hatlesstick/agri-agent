import { GrammyError, HttpError } from "grammy";
import { describe, expect, it, vi } from "vitest";
import { classifySendError, TelegramAlertSender } from "@/modules/telegram/adapters/TelegramAlertSender";

function apiError(error_code: number, parameters: Record<string, number> = {}): GrammyError {
  return new GrammyError("telegram error", { ok: false, error_code, description: "d", parameters } as never, "sendMessage", {});
}

const USER = "11111111-1111-4111-8111-111111111111";

describe("classifySendError", () => {
  it.each([
    ["the recipient blocked the bot", apiError(403), { outcome: "failed", reason: "blocked" }],
    ["Telegram asks to slow down", apiError(429, { retry_after: 12 }), { outcome: "retry", retryAfterSeconds: 12 }],
    ["rate limit without a delay", apiError(429), { outcome: "retry", retryAfterSeconds: 1 }],
    ["a rejected request", apiError(400), { outcome: "failed", reason: "rejected" }],
    ["a Telegram server error", apiError(502), { outcome: "uncertain" }],
    ["a network failure", new HttpError("network", new Error("socket hang up")), { outcome: "uncertain" }],
    ["an unexpected exception", new Error("boom"), { outcome: "uncertain" }],
  ])("maps %s", (_label, error, expected) => {
    expect(classifySendError(error)).toEqual(expected);
  });
});

describe("TelegramAlertSender", () => {
  it("sends to the stored chat and reports sent", async () => {
    const sender = { sendText: vi.fn(async () => undefined) };
    const identities = { findExternalId: vi.fn(async () => "424242") };
    const result = await new TelegramAlertSender(sender as never, identities).send({ userId: USER, text: "текст" });
    expect(result).toEqual({ outcome: "sent" });
    expect(sender.sendText).toHaveBeenCalledWith(424242, "текст");
    expect(identities.findExternalId).toHaveBeenCalledWith(USER, "telegram");
  });

  it("fails without sending when the user has no Telegram identity", async () => {
    const sender = { sendText: vi.fn(async () => undefined) };
    const result = await new TelegramAlertSender(sender as never, { findExternalId: async () => null }).send({ userId: USER, text: "текст" });
    expect(result).toEqual({ outcome: "failed", reason: "no_recipient" });
    expect(sender.sendText).not.toHaveBeenCalled();
  });

  it("passes the Telegram error through the classification", async () => {
    const sender = { sendText: vi.fn(async () => { throw apiError(403); }) };
    const result = await new TelegramAlertSender(sender as never, { findExternalId: async () => "7" }).send({ userId: USER, text: "t" });
    expect(result).toEqual({ outcome: "failed", reason: "blocked" });
  });
});
