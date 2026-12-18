import { Logger } from "@nestjs/common";
import { ALERT_DUE, type InngestClient } from "@/common/inngest";
import type { Clock } from "@/common/clock";
import type { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";

export const SCAN_INTERVAL_MS = 15 * 60 * 1000;
const FAN_OUT_CHUNK = 100;
const logger = new Logger("AlertsScan");

export function tickOf(now: Date): string {
  return new Date(Math.floor(now.getTime() / SCAN_INTERVAL_MS) * SCAN_INTERVAL_MS).toISOString();
}

export type AlertScanDeps = { delivery: Pick<AlertDeliveryService, "findDue">; clock: Clock };

export function createAlertScan(client: InngestClient, { delivery, clock }: AlertScanDeps) {
  return client.createFunction({ id: "alerts-scan-due", triggers: [{ cron: "*/15 * * * *" }] }, async ({ step }) => {
    const tick = tickOf(clock());
    const userIds = await step.run("find-due", async () => {
      const due = await delivery.findDue(clock());
      logger.log({ event: "alerts.scan", tick, due: due.length });
      return due;
    });
    for (let start = 0, chunk = 0; start < userIds.length; start += FAN_OUT_CHUNK, chunk += 1) {
      const events = userIds.slice(start, start + FAN_OUT_CHUNK).map((userId) => ({ name: ALERT_DUE, id: `alert-due-${userId}-${tick}`, data: { userId, tick } }));
      await step.sendEvent(`fan-out-${chunk}`, events);
    }
    return { due: userIds.length };
  });
}
