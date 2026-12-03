import { describe, expect, it, vi } from "vitest";
import { ACTION_DECIDED, ACTION_GRACE_MS, type InngestClient } from "@/common/inngest";
import { createActionLifecycle } from "@/modules/jobs/functions/action-lifecycle";
import { createSweepExpired } from "@/modules/jobs/functions/sweep-expired";

type Built = { config: { id: string; triggers: Array<Record<string, unknown>> }; handler: (context: unknown) => Promise<unknown> };

function fakeClient(): InngestClient {
  return { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } as unknown as InngestClient;
}

const USER = "11111111-1111-4111-8111-111111111111";
const ACTION = "22222222-2222-4222-8222-222222222222";
const EXPIRES = "2026-12-03T12:00:00.000Z";

function step(decision: unknown) {
  return {
    waitForEvent: vi.fn(async () => decision),
    run: vi.fn(async (_id: string, fn: () => unknown) => fn()),
  };
}

describe("action lifecycle", () => {
  it("waits for the decision until expiry plus grace, and expires nothing when a decision arrives", async () => {
    const actions = { expireIfAwaiting: vi.fn(async () => true) };
    const fn = createActionLifecycle(fakeClient(), { actions }) as unknown as Built;
    const tools = step({ data: { actionId: ACTION } });
    const result = await fn.handler({ event: { data: { userId: USER, actionId: ACTION, expiresAt: EXPIRES } }, step: tools });
    expect(result).toEqual({ outcome: "decided" });
    expect(tools.waitForEvent).toHaveBeenCalledWith("wait-for-decision", {
      event: ACTION_DECIDED,
      timeout: new Date(new Date(EXPIRES).getTime() + ACTION_GRACE_MS),
      match: "data.actionId",
    });
    expect(actions.expireIfAwaiting).not.toHaveBeenCalled();
  });

  it("expires the action when no decision arrives in time", async () => {
    const actions = { expireIfAwaiting: vi.fn(async () => true) };
    const fn = createActionLifecycle(fakeClient(), { actions }) as unknown as Built;
    const result = await fn.handler({ event: { data: { userId: USER, actionId: ACTION, expiresAt: EXPIRES } }, step: step(null) });
    expect(result).toEqual({ outcome: "expired" });
    expect(actions.expireIfAwaiting).toHaveBeenCalledWith(USER, ACTION, expect.any(Date));
  });

  it("reports already-settled when the action was decided or expired elsewhere", async () => {
    const actions = { expireIfAwaiting: vi.fn(async () => false) };
    const fn = createActionLifecycle(fakeClient(), { actions }) as unknown as Built;
    const result = await fn.handler({ event: { data: { userId: USER, actionId: ACTION, expiresAt: EXPIRES } }, step: step(null) });
    expect(result).toEqual({ outcome: "already-settled" });
  });

  it("rejects an event without a valid action id instead of acting on it", async () => {
    const actions = { expireIfAwaiting: vi.fn(async () => true) };
    const fn = createActionLifecycle(fakeClient(), { actions }) as unknown as Built;
    await expect(fn.handler({ event: { data: { userId: USER, actionId: "nope", expiresAt: EXPIRES } }, step: step(null) })).rejects.toThrow();
    expect(actions.expireIfAwaiting).not.toHaveBeenCalled();
  });
});

describe("sweep expired", () => {
  it("runs hourly and returns how many actions it expired", async () => {
    const actions = { expireDue: vi.fn(async () => 3) };
    const fn = createSweepExpired(fakeClient(), { actions }) as unknown as Built;
    expect(fn.config.triggers).toEqual([{ cron: "0 * * * *" }]);
    const tools = step(null);
    expect(await fn.handler({ step: tools })).toEqual({ expired: 3 });
    expect(tools.run).toHaveBeenCalledWith("expire-due", expect.any(Function));
  });
});
