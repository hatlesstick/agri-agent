import { Logger } from "@nestjs/common";
import type { InngestClient } from "@/common/inngest";
import type { Clock } from "@/common/clock";
import type { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";

const logger = new Logger("AlertsCleanup");

export type AlertCleanupDeps = { delivery: Pick<AlertDeliveryService, "cleanup">; clock: Clock };

export function createAlertCleanup(client: InngestClient, { delivery, clock }: AlertCleanupDeps) {
  return client.createFunction({ id: "alerts-cleanup", triggers: [{ cron: "0 3 * * *" }] }, async ({ step }) => {
    return step.run("cleanup", async () => {
      const result = await delivery.cleanup(clock());
      logger.log({ event: "alerts.cleanup", ...result });
      return result;
    });
  });
}
