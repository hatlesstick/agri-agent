import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DATABASE, type DatabaseHandle } from "@/database";
import { alertSettings } from "@/database/schema";
import type { AlertSettings } from "@agri/shared/contracts";

export type StoredAlertSettings = AlertSettings & { updatedAt: Date };

export function toStoredSettings(row: typeof alertSettings.$inferSelect): StoredAlertSettings {
  return {
    enabled: row.enabled,
    sendAt: row.sendAt,
    timezone: row.timezone,
    quietFrom: row.quietFrom,
    quietTo: row.quietTo,
    channels: row.channels as AlertSettings["channels"],
    locale: row.locale as AlertSettings["locale"],
    updatedAt: row.updatedAt,
  };
}

@Injectable()
export class AlertSettingsRepository {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async find(userId: string): Promise<StoredAlertSettings | null> {
    const [row] = await this.database.get().select().from(alertSettings).where(eq(alertSettings.userId, userId)).limit(1);
    return row ? toStoredSettings(row) : null;
  }

  async save(userId: string, settings: AlertSettings, now: Date): Promise<StoredAlertSettings> {
    const values = {
      enabled: settings.enabled,
      sendAt: settings.sendAt,
      timezone: settings.timezone,
      quietFrom: settings.quietFrom,
      quietTo: settings.quietTo,
      channels: [...settings.channels],
      locale: settings.locale,
      updatedAt: now,
    };
    await this.database
      .get()
      .insert(alertSettings)
      .values({ userId, ...values })
      .onConflictDoUpdate({ target: alertSettings.userId, set: values });
    return { ...settings, channels: [...settings.channels], updatedAt: now };
  }
}
