import { describe, expect, it } from "vitest";
import { parseTelegramUpdate } from "@/modules/telegram/validation/telegram-update";
import { splitForTelegram } from "@/modules/telegram/domain/split-message";
import { secretsMatch } from "@/modules/telegram/domain/secret";

const update = (overrides: Record<string, unknown> = {}) => ({
  update_id: 100,
  message: { message_id: 7, chat: { id: 555, type: "private" }, from: { id: 555 }, text: "Чи можна обприскувати в Lyon завтра?", ...overrides },
});

describe("parseTelegramUpdate", () => {
  it("reads a private text message", () => {
    expect(parseTelegramUpdate(update())).toEqual({
      kind: "message",
      event: { updateId: 100, chatId: 555, fromId: 555, messageId: 7, text: "Чи можна обприскувати в Lyon завтра?", location: null },
    });
  });

  it("reads a shared location as a message with coordinates", () => {
    const parsed = parseTelegramUpdate(update({ text: undefined, location: { latitude: 45.76, longitude: 4.84 } }));
    expect(parsed).toMatchObject({ kind: "message", event: { text: null, location: { latitude: 45.76, longitude: 4.84 } } });
  });

  it("reads a button press as a callback", () => {
    const parsed = parseTelegramUpdate({
      update_id: 101,
      callback_query: { id: "cb1", from: { id: 555 }, data: "ok:22222222-2222-4222-8222-222222222222", message: { message_id: 9, chat: { id: 555, type: "private" } } },
    });
    expect(parsed).toEqual({
      kind: "callback",
      event: { updateId: 101, callbackId: "cb1", chatId: 555, fromId: 555, messageId: 9, data: "ok:22222222-2222-4222-8222-222222222222" },
    });
  });

  it("ignores group messages, non-text updates and malformed bodies", () => {
    expect(parseTelegramUpdate(update({ chat: { id: -1, type: "group" } }))).toBeNull();
    expect(parseTelegramUpdate({ update_id: 1, message: { message_id: 2, chat: { id: 3, type: "private" }, from: { id: 3 } } })).toBeNull();
    expect(parseTelegramUpdate({ nonsense: true })).toBeNull();
  });
});

describe("splitForTelegram", () => {
  it("keeps a short reply in one piece", () => {
    expect(splitForTelegram("Так, можна.")).toEqual(["Так, можна."]);
  });

  it("splits a long reply into pieces under the Telegram limit, without losing words", () => {
    const text = Array.from({ length: 900 }, (_, index) => `слово${index}`).join(" ");
    const parts = splitForTelegram(text);
    expect(parts.length).toBeGreaterThan(1);
    for (const part of parts) expect(part.length).toBeLessThanOrEqual(4096);
    expect(parts.join(" ").split(/\s+/)).toEqual(text.split(/\s+/));
  });
});

describe("secretsMatch", () => {
  it("accepts only the exact secret", () => {
    expect(secretsMatch("a".repeat(40), "a".repeat(40))).toBe(true);
    expect(secretsMatch("a".repeat(40), "a".repeat(39) + "b")).toBe(false);
    expect(secretsMatch("a".repeat(40), undefined)).toBe(false);
  });
});
