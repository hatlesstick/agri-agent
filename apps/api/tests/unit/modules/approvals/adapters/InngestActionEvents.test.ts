import { describe, expect, it, vi } from "vitest";
import type { InngestClient } from "@/common/inngest";
import { InngestActionEvents } from "@/modules/approvals/adapters/InngestActionEvents";

const ACTION = "22222222-2222-4222-8222-222222222222";
const USER = "11111111-1111-4111-8111-111111111111";

describe("InngestActionEvents", () => {
  it("sends action/created with a stable id so a retry does not duplicate the run", async () => {
    const send = vi.fn(async () => undefined);
    const events = new InngestActionEvents({ send } as unknown as InngestClient);
    await events.created({ id: ACTION, userId: USER, expiresAt: new Date("2026-12-03T12:00:00.000Z") });
    expect(send).toHaveBeenCalledWith({
      id: `action-created-${ACTION}`,
      name: "action/created",
      data: { userId: USER, actionId: ACTION, expiresAt: "2026-12-03T12:00:00.000Z" },
    });
  });

  it("sends action/decided for the decided action", async () => {
    const send = vi.fn(async () => undefined);
    const events = new InngestActionEvents({ send } as unknown as InngestClient);
    await events.decided({ id: ACTION, userId: USER });
    expect(send).toHaveBeenCalledWith({ id: `action-decided-${ACTION}`, name: "action/decided", data: { userId: USER, actionId: ACTION } });
  });
});
