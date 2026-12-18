import { NonRetriableError } from "inngest";
import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { createAlertHealth } from "@/modules/alerts/functions/alert-health";

type Built = { handler: (context: unknown) => Promise<unknown> };

const NOW = new Date("2026-12-18T09:00:00Z");
const ZERO = { pending: 0, sending: 0, sent: 3, failed: 0, unknown: 0, skipped: 1 };

function fakeClient(): InngestClient {
  return { createFunction: (config: unknown, handler: unknown) => ({ config, handler }) } as unknown as InngestClient;
}

function steps() {
  return { run: vi.fn(async (_id: string, fn: () => unknown) => fn()) };
}

describe("alert health", () => {
  it("reports the counts and succeeds when nothing failed", async () => {
    const delivery = { statusCounts: vi.fn(async () => ZERO) };
    const fn = createAlertHealth(fakeClient(), { delivery, clock: () => NOW }) as unknown as Built;
    expect(await fn.handler({ step: steps() })).toEqual(ZERO);
    expect(delivery.statusCounts).toHaveBeenCalledWith(NOW, 60 * 60 * 1000);
  });

  it("fails the run when a delivery failed or is unknown in the last hour", async () => {
    const delivery = { statusCounts: vi.fn(async () => ({ ...ZERO, failed: 1, unknown: 1 })) };
    const fn = createAlertHealth(fakeClient(), { delivery, clock: () => NOW }) as unknown as Built;
    await expect(fn.handler({ step: steps() })).rejects.toBeInstanceOf(NonRetriableError);
  });
});
