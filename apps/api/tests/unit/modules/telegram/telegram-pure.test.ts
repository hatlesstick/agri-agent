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
    expect(parseTelegramUpdate(update())).toEqual({ updateId: 100, chatId: 555, fromId: 555, messageId: 7, text: "Чи можна обприскувати в Lyon завтра?" });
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
