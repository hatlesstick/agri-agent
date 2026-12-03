import { describe, expect, it, vi } from "vitest";
import { PendingActionsService } from "@/modules/approvals/PendingActionsService";
import type { ActionEventsPort, PendingActionRecord } from "@/modules/approvals/approvals.types";
import type { PendingActionsRepository } from "@/modules/approvals/repositories/PendingActionsRepository";
import type { PendingActionsSystemRepository } from "@/modules/approvals/repositories/PendingActionsSystemRepository";

const USER = "11111111-1111-4111-8111-111111111111";
const ACTION = "22222222-2222-4222-8222-222222222222";
const EXPIRES = new Date("2026-12-03T12:00:00.000Z");
const RECORD: PendingActionRecord = { id: ACTION, userId: USER, type: "field.save", payload: {}, status: "awaiting_confirmation", expiresAt: EXPIRES };

function events(overrides: Partial<ActionEventsPort> = {}): ActionEventsPort {
  return { created: vi.fn(async () => undefined), decided: vi.fn(async () => undefined), ...overrides };
}

function service(repository: Partial<PendingActionsRepository>, port: ActionEventsPort) {
  return new PendingActionsService(repository as PendingActionsRepository, {} as PendingActionsSystemRepository, port);
}

describe("PendingActionsService events", () => {
  it("announces a new proposal as action/created", async () => {
    const port = events();
    const svc = service({ propose: vi.fn(async () => RECORD) }, port);
    const created = await svc.propose({ userId: USER, channel: "web", type: "field.save", payload: {}, expiresAt: EXPIRES, idempotencyKey: "k" });
    expect(created).toEqual(RECORD);
    expect(port.created).toHaveBeenCalledWith({ id: ACTION, userId: USER, expiresAt: EXPIRES });
  });

  it("still returns the proposal when the event cannot be sent; the sweep covers it", async () => {
    const port = events({ created: vi.fn(async () => Promise.reject(new Error("inngest down"))) });
    const svc = service({ propose: vi.fn(async () => RECORD) }, port);
    await expect(svc.propose({ userId: USER, channel: "web", type: "field.save", payload: {}, expiresAt: EXPIRES, idempotencyKey: "k" })).resolves.toEqual(RECORD);
  });

  it("announces a decision only when it was claimed", async () => {
    const port = events();
    const claim = vi.fn(async () => ({ ...RECORD, status: "rejected" }));
    const svc = service({ claim, audit: vi.fn(async () => undefined) }, port);
    await svc.decide({ userId: USER, actionId: ACTION, decision: "rejected", now: EXPIRES, executors: {} });
    expect(port.decided).toHaveBeenCalledWith({ id: ACTION, userId: USER });
  });

  it("does not announce a decision that was not claimed", async () => {
    const port = events();
    const svc = service({ claim: vi.fn(async () => null), find: vi.fn(async () => null) }, port);
    await svc.decide({ userId: USER, actionId: ACTION, decision: "confirmed", now: EXPIRES, executors: {} });
    expect(port.decided).not.toHaveBeenCalled();
  });
});
