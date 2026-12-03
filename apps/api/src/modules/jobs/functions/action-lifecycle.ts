import { z } from "zod";
import { ACTION_CREATED, ACTION_DECIDED, ACTION_GRACE_MS, type InngestClient } from "@/common/inngest";
import type { PendingActionsService } from "@/modules/approvals";

const createdEventSchema = z.object({ userId: z.string().uuid(), actionId: z.string().uuid(), expiresAt: z.string().datetime() });

export type ActionLifecycleDeps = { actions: Pick<PendingActionsService, "expireIfAwaiting"> };

export function createActionLifecycle(client: InngestClient, { actions }: ActionLifecycleDeps) {
  return client.createFunction({ id: "action-lifecycle", triggers: [{ event: ACTION_CREATED }] }, async ({ event, step }) => {
    const { userId, actionId, expiresAt } = createdEventSchema.parse(event.data);
    const deadline = new Date(new Date(expiresAt).getTime() + ACTION_GRACE_MS);
    const decided = await step.waitForEvent("wait-for-decision", { event: ACTION_DECIDED, timeout: deadline, match: "data.actionId" });
    if (decided) return { outcome: "decided" as const };
    const expired = await step.run("expire-if-awaiting", () => actions.expireIfAwaiting(userId, actionId, new Date()));
    return { outcome: expired ? ("expired" as const) : ("already-settled" as const) };
  });
}
