import type { InngestClient } from "@/common/inngest";
import type { Clock } from "@/common/clock";
import type { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";

export type AlertCleanupDeps = { delivery: Pick<AlertDeliveryService, "cleanup">; clock: Clock };

export function createAlertCleanup(client: InngestClient, { delivery, clock }: AlertCleanupDeps) {
  return client.createFunction({ id: "alerts-cleanup", triggers: [{ cron: "0 3 * * *" }] }, async ({ step }) => {
    return step.run("cleanup", () => delivery.cleanup(clock()));
  });
}
