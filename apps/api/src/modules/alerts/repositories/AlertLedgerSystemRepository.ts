import { and, eq, lt } from "drizzle-orm";
import { Inject, Injectable } from "@nestjs/common";
import { DATABASE, type DatabaseHandle } from "@/database";
import { alertSettings, alerts } from "@/database/schema";
import { toStoredSettings, type StoredAlertSettings } from "@/modules/alerts/repositories/AlertSettingsRepository";

@Injectable()
export class AlertLedgerSystemRepository {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async listEnabledSettings(): Promise<Array<StoredAlertSettings & { userId: string }>> {
    const rows = await this.database.get().select().from(alertSettings).where(eq(alertSettings.enabled, true));
    return rows.map((row) => ({ ...toStoredSettings(row), userId: row.userId }));
  }

  async expireStale(olderThan: Date, now: Date): Promise<number> {
    const pending = await this.database.get().update(alerts).set({ status: "skipped", updatedAt: now }).where(and(eq(alerts.status, "pending"), lt(alerts.createdAt, olderThan))).returning({ id: alerts.id });
    const sending = await this.database.get().update(alerts).set({ status: "unknown", updatedAt: now }).where(and(eq(alerts.status, "sending"), lt(alerts.createdAt, olderThan))).returning({ id: alerts.id });
    return pending.length + sending.length;
  }

  async deleteBefore(localDate: string): Promise<number> {
    const deleted = await this.database.get().delete(alerts).where(lt(alerts.localDate, localDate)).returning({ id: alerts.id });
    return deleted.length;
  }
}
