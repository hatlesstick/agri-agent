import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { createCallbackReceived } from "@/modules/telegram/functions/callback-received";

type Built = { handler: (context: unknown) => Promise<unknown> };

const ACTION = "22222222-2222-4222-8222-222222222222";
const EVENT = { updateId: 101, callbackId: "cb1", chatId: 555, fromId: 555, messageId: 9, data: `ok:${ACTION}` };

function build(decision: { ok: true; action: unknown } | { ok: false; reason: "not_found" | "not_awaiting" | "expired" | "execution_failed" }) {
  const sender = { answerCallback: vi.fn(async () => undefined), clearButtons: vi.fn(async () => undefined), sendText: vi.fn(), typing: vi.fn() };
  const decider = { decide: vi.fn(async () => decision) };
  const deps = { identities: { findOrCreateUser: vi.fn(async () => ({ userId: "u1" })) }, decider, executors: {}, sender };
  const client = { createFunction: (_config: unknown, handler: unknown) => ({ handler }) } as unknown as InngestClient;
  const fn = createCallbackReceived(client, deps as never) as unknown as Built;
  const run = vi.fn(async (_id: string, work: () => unknown) => work());
  return { fn, deps, sender, decider, run };
}

describe("telegram callback function", () => {
  it("confirms the owner's action, answers the press and removes the buttons", async () => {
    const { fn, decider, sender, run } = build({ ok: true, action: {} });
    const result = await fn.handler({ event: { data: EVENT }, step: { run } });
    expect(decider.decide).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", actionId: ACTION, decision: "confirmed" }));
    expect(sender.answerCallback).toHaveBeenCalledWith("cb1", "Готово ✅");
    expect(sender.clearButtons).toHaveBeenCalledWith(555, 9);
    expect(result).toEqual({ outcome: "decided" });
  });

  it("rejects when the button says reject", async () => {
    const { fn, decider, run } = build({ ok: true, action: {} });
    await fn.handler({ event: { data: { ...EVENT, data: `no:${ACTION}` } }, step: { run } });
    expect(decider.decide).toHaveBeenCalledWith(expect.objectContaining({ decision: "rejected" }));
  });

  it("tells the user why an action cannot be decided and keeps the buttons", async () => {
    const { fn, sender, run } = build({ ok: false, reason: "expired" });
    const result = await fn.handler({ event: { data: EVENT }, step: { run } });
    expect(sender.answerCallback).toHaveBeenCalledWith("cb1", "Строк підтвердження минув.");
    expect(sender.clearButtons).not.toHaveBeenCalled();
    expect(result).toEqual({ outcome: "expired" });
  });

  it("ignores data it does not recognise, without deciding anything", async () => {
    const { fn, decider, sender, run } = build({ ok: true, action: {} });
    const result = await fn.handler({ event: { data: { ...EVENT, data: "drop table" } }, step: { run } });
    expect(decider.decide).not.toHaveBeenCalled();
    expect(sender.answerCallback).toHaveBeenCalledWith("cb1", "Невідома дія.");
    expect(result).toEqual({ outcome: "invalid" });
  });
});
