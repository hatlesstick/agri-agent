import type { InngestClient } from "@/common/inngest";
import type { PendingActionsService } from "@/modules/approvals";

export type SweepExpiredDeps = { actions: Pick<PendingActionsService, "expireDue"> };

export function createSweepExpired(client: InngestClient, { actions }: SweepExpiredDeps) {
  return client.createFunction({ id: "actions-sweep-expired", triggers: [{ cron: "0 * * * *" }] }, async ({ step }) => {
    const expired = await step.run("expire-due", () => actions.expireDue(new Date()));
    return { expired };
  });
}
