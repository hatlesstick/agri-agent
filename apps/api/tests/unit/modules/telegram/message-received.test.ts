import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { createMessageReceived } from "@/modules/telegram/functions/message-received";

type Built = { handler: (context: unknown) => Promise<unknown> };

const EVENT = { updateId: 100, chatId: 555, fromId: 555, messageId: 7, text: "Чи можна обприскувати?" };

function build(overrides: { reply?: string; sender?: Record<string, unknown> } = {}) {
  const sender = { sendText: vi.fn(async () => undefined), typing: vi.fn(async () => undefined), ...overrides.sender };
  const deps = {
    identities: { findOrCreateUser: vi.fn(async () => ({ userId: "u1" })) },
    conversations: { ensureChat: vi.fn(async () => "conv1") },
    replier: { answer: vi.fn(async () => overrides.reply ?? "Так, можна.") },
    sender,
  };
  const client = { createFunction: (_config: unknown, handler: unknown) => ({ handler }) } as unknown as InngestClient;
  const fn = createMessageReceived(client, deps) as unknown as Built;
  const run = vi.fn(async (_id: string, work: () => unknown) => work());
  return { fn, deps, sender, run };
}

describe("telegram message function", () => {
  it("resolves the user and the chat, answers, then sends the reply", async () => {
    const { fn, deps, sender, run } = build();
    await fn.handler({ event: { data: EVENT }, step: { run } });
    expect(deps.identities.findOrCreateUser).toHaveBeenCalledWith({ provider: "telegram", externalId: "555" });
    expect(deps.conversations.ensureChat).toHaveBeenCalledWith("u1", "555", expect.any(Date));
    expect(deps.replier.answer).toHaveBeenCalledWith({ userId: "u1", conversationId: "conv1", text: EVENT.text, now: expect.any(Date) });
    expect(sender.sendText).toHaveBeenCalledWith(555, "Так, можна.");
    expect(run.mock.calls.map(([id]) => id)).toEqual(["resolve-user", "resolve-chat", "typing", "answer", "reply"]);
  });

  it("still answers when the typing indicator fails", async () => {
    const { fn, sender, run } = build({ sender: { typing: vi.fn(async () => Promise.reject(new Error("telegram down"))) } });
    await fn.handler({ event: { data: EVENT }, step: { run } });
    expect(sender.sendText).toHaveBeenCalled();
  });
});
