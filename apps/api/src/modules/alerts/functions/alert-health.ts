import { Logger } from "@nestjs/common";
import { NonRetriableError } from "inngest";
import type { InngestClient } from "@/common/inngest";
import type { Clock } from "@/common/clock";
import type { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";

const HOUR_MS = 60 * 60 * 1000;
const logger = new Logger("AlertsHealth");

export type AlertHealthDeps = { delivery: Pick<AlertDeliveryService, "statusCounts">; clock: Clock };

export function createAlertHealth(client: InngestClient, { delivery, clock }: AlertHealthDeps) {
  return client.createFunction({ id: "alerts-health", triggers: [{ cron: "0 * * * *" }] }, async ({ step }) => {
    const counts = await step.run("count-statuses", () => delivery.statusCounts(clock(), HOUR_MS));
    await step.run("log-statuses", () => {
      logger.log({ event: "alerts.status_counts", windowHours: 1, counts });
    });
    const failures = counts.failed + counts.unknown;
    if (failures > 0) {
      logger.error({ event: "alerts.failed_or_unknown", windowHours: 1, failed: counts.failed, unknown: counts.unknown });
      throw new NonRetriableError(`${failures} morning alert deliveries failed or are unknown in the last hour`);
    }
    return counts;
  });
}
