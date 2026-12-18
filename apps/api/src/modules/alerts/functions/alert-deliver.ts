import { z } from "zod";
import { Logger } from "@nestjs/common";
import { RetryAfterError } from "inngest";
import { ALERT_DUE, type InngestClient } from "@/common/inngest";
import type { Clock } from "@/common/clock";
import type { AlertDeliveryService } from "@/modules/alerts/AlertDeliveryService";

const dueEventSchema = z.object({ userId: z.uuid(), tick: z.iso.datetime() });

export const DELIVER_RETRIES = 3;
const logger = new Logger("AlertsDeliver");

function countStatuses(statuses: string[]): Record<string, number> {
  return statuses.reduce<Record<string, number>>((counts, status) => ({ ...counts, [status]: (counts[status] ?? 0) + 1 }), {});
}

export type AlertDeliverDeps = { delivery: Pick<AlertDeliveryService, "open" | "prepare" | "send">; clock: Clock };

export function createAlertDeliver(client: InngestClient, { delivery, clock }: AlertDeliverDeps) {
  return client.createFunction(
    { id: "alerts-deliver", triggers: [{ event: ALERT_DUE }], retries: DELIVER_RETRIES, concurrency: { limit: 10 } },
    async ({ event, step, attempt, maxAttempts }) => {
      const { userId } = dueEventSchema.parse(event.data);
      const opened = await step.run("open", () => delivery.open(userId, clock()));
      if (opened.outcome !== "open") return { outcome: opened.outcome };
      const pending = opened.rows.filter((row) => row.status === "pending");
      if (pending.length === 0) return { outcome: "already-final" as const };
      const lastAttempt = attempt + 1 >= (maxAttempts ?? 1);
      const prepared = await step.run("prepare", () => delivery.prepare({ userId, rows: pending, lastAttempt }));
      const statuses: string[] = [];
      for (const row of prepared.claimed) {
        const status = await step.run(`send-${row.id}`, async () => {
          const sent = await delivery.send(userId, row.id);
          if (sent.kind === "retry") throw new RetryAfterError("channel_rate_limited", sent.retryAfterSeconds * 1000);
          return sent.status;
        });
        statuses.push(status);
      }
      await step.run("log-outcome", () => {
        logger.log({ event: "alerts.delivered", statuses: countStatuses(statuses) });
      });
      return { outcome: "delivered" as const, claimed: prepared.claimed.length };
    },
  );
}
