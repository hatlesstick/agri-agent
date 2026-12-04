import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { createMessageReceived } from "@/modules/telegram/functions/message-received";

type Built = { handler: (context: unknown) => Promise<unknown> };

const EVENT = { updateId: 100, chatId: 555, fromId: 555, messageId: 7, text: "Чи можна обприскувати?", location: null };
const LOCATION_EVENT = { ...EVENT, text: null, location: { latitude: 45.76, longitude: 4.84 } };

function build(overrides: { reply?: string; pending?: Array<{ id: string; type: string; payload: Record<string, unknown> }>; sender?: Record<string, unknown> } = {}) {
  const sender = { sendText: vi.fn(async (chatId: number, text: string, rows?: unknown) => ({ chatId, text, rows })), typing: vi.fn(async () => undefined), ...overrides.sender };
  const deps = {
    identities: { findOrCreateUser: vi.fn(async () => ({ userId: "u1" })) },
    conversations: { ensureChat: vi.fn(async () => "conv1") },
    replier: { answer: vi.fn(async () => overrides.reply ?? "Так, можна.") },
    linker: { redeem: vi.fn(async (code: string, telegramUserId: string) => (code && telegramUserId ? ("linked" as const) : ("invalid" as const))) },
    actions: {
      propose: vi.fn(async () => ({ id: "33333333-3333-4333-8333-333333333333", type: "field.save", payload: { name: "Місце 45.760, 4.840" } })),
      listAwaitingSince: vi.fn(async () => overrides.pending ?? []),
    },
    sender,
  };
  const client = { createFunction: (_config: unknown, handler: unknown) => ({ handler }) } as unknown as InngestClient;
  const fn = createMessageReceived(client, deps as never) as unknown as Built;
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
    expect(run.mock.calls.map(([id]) => id)).toEqual(["resolve-user", "resolve-chat", "typing", "start", "answer", "pending", "reply"]);
  });

  it("offers approve and reject buttons for proposals made during the answer", async () => {
    const id = "22222222-2222-4222-8222-222222222222";
    const { fn, sender, run } = build({ pending: [{ id, type: "field.save", payload: { name: "Wheat near Lyon" } }] });
    await fn.handler({ event: { data: EVENT }, step: { run } });
    const [chatId, text, rows] = sender.sendText.mock.calls.at(-1) as unknown as [number, string, Array<Array<{ text: string; data: string }>>];
    expect(chatId).toBe(555);
    expect(text).toContain("зберегти поле «Wheat near Lyon»");
    expect(rows).toEqual([[{ text: "✅ Підтвердити", data: `ok:${id}` }, { text: "❌ Відхилити", data: `no:${id}` }]]);
  });

  it("turns a shared location into a field proposal with confirm buttons", async () => {
    const { fn, deps, sender, run } = build();
    await fn.handler({ event: { data: LOCATION_EVENT }, step: { run } });
    expect(deps.actions.propose).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", channel: "telegram", type: "field.save", payload: expect.objectContaining({ lat: 45.76, lon: 4.84 }) }));
    expect(deps.replier.answer).not.toHaveBeenCalled();
    expect(sender.sendText.mock.calls.at(-1)?.[2]).toHaveLength(1);
    expect(run.mock.calls.map(([id]) => id)).toEqual(["resolve-user", "resolve-chat", "typing", "propose-location", "reply"]);
  });

  it("still answers when the typing indicator fails", async () => {
    const { fn, sender, run } = build({ sender: { typing: vi.fn(async () => Promise.reject(new Error("telegram down"))) } });
    await fn.handler({ event: { data: EVENT }, step: { run } });
    expect(sender.sendText).toHaveBeenCalled();
  });

  it("links the Telegram account when a code is sent with /link", async () => {
    const { fn, deps, sender, run } = build();
    const result = await fn.handler({ event: { data: { ...EVENT, text: "/link ABC23DEFG" } }, step: { run } });
    expect(deps.linker.redeem).toHaveBeenCalledWith("ABC23DEFG", "u1");
    expect(deps.replier.answer).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledWith(555, expect.stringContaining("з'єднано"));
    expect(result).toEqual({ chatId: 555, link: "linked" });
  });

  it("explains how to link when /link has no code", async () => {
    const { fn, deps, sender, run } = build();
    const result = await fn.handler({ event: { data: { ...EVENT, text: "/link" } }, step: { run } });
    expect(deps.linker.redeem).not.toHaveBeenCalled();
    expect(sender.sendText).toHaveBeenCalledWith(555, expect.stringContaining("/link КОД"));
    expect(result).toEqual({ chatId: 555, link: "help" });
  });
});
