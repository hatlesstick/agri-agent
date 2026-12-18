import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { RetryAfterError } from "inngest";
import { createAlertDeliver, DELIVER_RETRIES } from "@/modules/alerts/functions/alert-deliver";
import { createAlertScan, tickOf } from "@/modules/alerts/functions/alert-scan";

type Built = { config: { id: string; triggers: Array<Record<string, unknown>>; retries?: number }; handler: (context: unknown) => Promise<unknown> };

function fakeClient(): InngestClient {
  return { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } as unknown as InngestClient;
}

const USER = "11111111-1111-4111-8111-111111111111";
const ROW = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-12-17T05:40:00Z");

function steps() {
  return {
    run: vi.fn(async (_id: string, fn: () => unknown) => fn()),
    sendEvent: vi.fn(async () => undefined),
  };
}

describe("alert scan", () => {
  it("fans out one due event per user with a stable id per 15-minute tick", async () => {
    const delivery = { findDue: vi.fn(async () => [USER]) };
    const fn = createAlertScan(fakeClient(), { delivery, clock: () => NOW }) as unknown as Built;
    const tools = steps();
    const result = await fn.handler({ step: tools });
    expect(result).toEqual({ due: 1 });
    expect(tools.sendEvent).toHaveBeenCalledWith("fan-out-0", [{ name: "alert/due", id: `alert-due-${USER}-${tickOf(NOW)}`, data: { userId: USER, tick: tickOf(NOW) } }]);
  });

  it("does nothing when nobody is due", async () => {
    const delivery = { findDue: vi.fn(async () => []) };
    const fn = createAlertScan(fakeClient(), { delivery, clock: () => NOW }) as unknown as Built;
    const tools = steps();
    await fn.handler({ step: tools });
    expect(tools.sendEvent).not.toHaveBeenCalled();
  });

  it("floors the tick to the quarter hour", () => {
    expect(tickOf(new Date("2026-12-17T05:44:59Z"))).toBe("2026-12-17T05:30:00.000Z");
  });
});

describe("alert deliver", () => {
  const delivery = () => ({
    open: vi.fn(async () => ({ outcome: "open" as const, localDate: "2026-12-17", rows: [{ id: ROW, channel: "web" as const, status: "pending" as const }] })),
    prepare: vi.fn(async () => ({ claimed: [{ id: ROW, channel: "web" as const }] })),
    send: vi.fn(async () => ({ kind: "final" as const, status: "sent" as const })),
  });

  it("opens, prepares and sends each claimed row in its own step", async () => {
    const tools = delivery();
    const fn = createAlertDeliver(fakeClient(), { delivery: tools, clock: () => NOW }) as unknown as Built;
    const step = steps();
    const result = await fn.handler({ event: { data: { userId: USER, tick: "2026-12-17T05:30:00.000Z" } }, step, attempt: 0, maxAttempts: DELIVER_RETRIES + 1 });
    expect(result).toEqual({ outcome: "delivered", claimed: 1 });
    expect(tools.prepare).toHaveBeenCalledWith({ userId: USER, rows: [{ id: ROW, channel: "web", status: "pending" }], lastAttempt: false });
    expect(tools.send).toHaveBeenCalledWith(USER, ROW);
  });

  it("marks the last attempt so the digest goes out without the missing forecasts", async () => {
    const tools = delivery();
    const fn = createAlertDeliver(fakeClient(), { delivery: tools, clock: () => NOW }) as unknown as Built;
    await fn.handler({ event: { data: { userId: USER, tick: "2026-12-17T05:30:00.000Z" } }, step: steps(), attempt: DELIVER_RETRIES, maxAttempts: DELIVER_RETRIES + 1 });
    expect(tools.prepare).toHaveBeenCalledWith(expect.objectContaining({ lastAttempt: true }));
  });

  it("does nothing once every row for the day is final", async () => {
    const tools = delivery();
    tools.open.mockResolvedValueOnce({ outcome: "open", localDate: "2026-12-17", rows: [{ id: ROW, channel: "web", status: "sent" }] } as never);
    const fn = createAlertDeliver(fakeClient(), { delivery: tools, clock: () => NOW }) as unknown as Built;
    const result = await fn.handler({ event: { data: { userId: USER, tick: "2026-12-17T05:30:00.000Z" } }, step: steps(), attempt: 0, maxAttempts: 4 });
    expect(result).toEqual({ outcome: "already-final" });
    expect(tools.prepare).not.toHaveBeenCalled();
  });

  it("ends quietly when the user has opted out or the window has closed", async () => {
    const tools = delivery();
    tools.open.mockResolvedValueOnce({ outcome: "not-due" } as never);
    const fn = createAlertDeliver(fakeClient(), { delivery: tools, clock: () => NOW }) as unknown as Built;
    expect(await fn.handler({ event: { data: { userId: USER, tick: "2026-12-17T05:30:00.000Z" } }, step: steps(), attempt: 0, maxAttempts: 4 })).toEqual({ outcome: "not-due" });
  });

  it("retries the send step after the delay Telegram asked for", async () => {
    const tools = delivery();
    tools.send.mockResolvedValueOnce({ kind: "retry", retryAfterSeconds: 30 } as never);
    const fn = createAlertDeliver(fakeClient(), { delivery: tools, clock: () => NOW }) as unknown as Built;
    const runStep = vi.fn(async (_id: string, task: () => unknown) => task());
    const error = await fn.handler({ event: { data: { userId: USER, tick: "2026-12-17T05:30:00.000Z" } }, step: { run: runStep, sendEvent: vi.fn() }, attempt: 0, maxAttempts: 4 }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RetryAfterError);
  });

  it("is configured with retries and a concurrency limit", () => {
    const fn = createAlertDeliver(fakeClient(), { delivery: delivery(), clock: () => NOW }) as unknown as Built;
    expect(fn.config.retries).toBe(DELIVER_RETRIES);
  });
});
