import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { Inject, Injectable } from "@nestjs/common";
import { DATABASE, type DatabaseHandle } from "@/database";
import { alertSettings, alerts } from "@/database/schema";
import { toStoredSettings, type StoredAlertSettings } from "@/modules/alerts/repositories/AlertSettingsRepository";
import type { AlertChannel, AlertRowStatus, SendOutcome } from "@/modules/alerts/alerts.types";
import type { AlertItem } from "@agri/shared/contracts";

export type LedgerRow = { id: string; channel: AlertChannel; status: AlertRowStatus };

export type OpenDayResult = { outcome: "opted-out" } | { outcome: "not-due" } | { outcome: "open"; localDate: string; rows: LedgerRow[] };

export type ClaimOutcome = "claimed" | "uncertain" | "skipped" | "final" | "missing";

export type DueDecision = (settings: StoredAlertSettings) => string | null;

export type ReadRow = { id: string; channel: AlertChannel; status: AlertRowStatus; content: string | null };

const FINAL_STATUS: Record<SendOutcome, "sent" | "failed" | "unknown"> = { sent: "sent", failed: "failed", uncertain: "unknown" };

export function finalStatusOf(outcome: SendOutcome): "sent" | "failed" | "unknown" {
  return FINAL_STATUS[outcome];
}

@Injectable()
export class AlertLedgerRepository {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async openDay(userId: string, channels: AlertChannel[], decide: DueDecision): Promise<OpenDayResult> {
    return this.database.get().transaction(async (tx) => {
      const [settingsRow] = await tx.select().from(alertSettings).where(eq(alertSettings.userId, userId)).for("update").limit(1);
      if (!settingsRow) return { outcome: "opted-out" as const };
      const settings = toStoredSettings(settingsRow);
      if (!settings.enabled) return { outcome: "opted-out" as const };
      const localDate = decide(settings);
      if (localDate === null) return { outcome: "not-due" as const };
      if (channels.length > 0) {
        await tx
          .insert(alerts)
          .values(channels.map((channel) => ({ userId, localDate, channel, status: "pending" })))
          .onConflictDoNothing({ target: [alerts.userId, alerts.localDate, alerts.channel] });
      }
      const rows = await tx
        .select({ id: alerts.id, channel: alerts.channel, status: alerts.status })
        .from(alerts)
        .where(and(eq(alerts.userId, userId), eq(alerts.localDate, localDate), inArray(alerts.channel, channels)));
      return { outcome: "open" as const, localDate, rows: rows.map(toLedgerRow) };
    });
  }

  async claimRow(userId: string, rowId: string, text: string, now: Date, decide: DueDecision): Promise<ClaimOutcome> {
    return this.database.get().transaction(async (tx) => {
      const [settingsRow] = await tx.select().from(alertSettings).where(eq(alertSettings.userId, userId)).for("update").limit(1);
      const [row] = await tx.select().from(alerts).where(and(eq(alerts.id, rowId), eq(alerts.userId, userId))).for("update").limit(1);
      if (!row) return "missing";
      if (row.status === "sending") {
        await tx.update(alerts).set({ status: "unknown", updatedAt: now }).where(eq(alerts.id, rowId));
        return "uncertain";
      }
      if (row.status !== "pending") return "final";
      const stillDue = settingsRow ? decide(toStoredSettings(settingsRow)) !== null : false;
      if (!stillDue) {
        await tx.update(alerts).set({ status: "skipped", updatedAt: now }).where(eq(alerts.id, rowId));
        return "skipped";
      }
      await tx.update(alerts).set({ status: "sending", content: text, updatedAt: now }).where(eq(alerts.id, rowId));
      return "claimed";
    });
  }

  async skipRow(userId: string, rowId: string, now: Date): Promise<void> {
    await this.database.get().update(alerts).set({ status: "skipped", updatedAt: now }).where(and(eq(alerts.id, rowId), eq(alerts.userId, userId), eq(alerts.status, "pending")));
  }

  async readRow(userId: string, rowId: string): Promise<ReadRow | null> {
    const [row] = await this.database.get().select().from(alerts).where(and(eq(alerts.id, rowId), eq(alerts.userId, userId))).limit(1);
    return row ? { id: row.id, channel: row.channel as AlertChannel, status: row.status as AlertRowStatus, content: row.content } : null;
  }

  async finish(userId: string, rowId: string, status: "sent" | "failed" | "unknown", now: Date): Promise<void> {
    await this.database
      .get()
      .update(alerts)
      .set({ status, sentAt: status === "sent" ? now : null, updatedAt: now })
      .where(and(eq(alerts.id, rowId), eq(alerts.userId, userId)));
  }

  async listSent(userId: string, limit: number): Promise<AlertItem[]> {
    const rows = await this.database
      .get()
      .select()
      .from(alerts)
      .where(and(eq(alerts.userId, userId), eq(alerts.status, "sent"), isNotNull(alerts.content), isNotNull(alerts.sentAt)))
      .orderBy(desc(alerts.localDate), desc(alerts.sentAt))
      .limit(limit);
    return rows.map((row) => ({
      id: row.id,
      localDate: row.localDate,
      channel: row.channel as AlertChannel,
      content: row.content ?? "",
      sentAt: (row.sentAt ?? row.createdAt).toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
    }));
  }

  async countUnread(userId: string): Promise<number> {
    const [row] = await this.database
      .get()
      .select({ count: sql<number>`count(*)::int` })
      .from(alerts)
      .where(and(eq(alerts.userId, userId), eq(alerts.status, "sent"), isNull(alerts.readAt)));
    return row.count;
  }

  async markRead(userId: string, rowId: string, now: Date): Promise<AlertItem | null> {
    const [row] = await this.database
      .get()
      .update(alerts)
      .set({ readAt: sql`coalesce(${alerts.readAt}, ${now.toISOString()}::timestamptz)` })
      .where(and(eq(alerts.id, rowId), eq(alerts.userId, userId), eq(alerts.status, "sent")))
      .returning();
    if (!row || row.content === null || row.sentAt === null) return null;
    return {
      id: row.id,
      localDate: row.localDate,
      channel: row.channel as AlertChannel,
      content: row.content,
      sentAt: row.sentAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
    };
  }

  async countRows(userId: string): Promise<number> {
    const [row] = await this.database.get().select({ count: sql<number>`count(*)::int` }).from(alerts).where(eq(alerts.userId, userId));
    return row.count;
  }
}

function toLedgerRow(row: { id: string; channel: string; status: string }): LedgerRow {
  return { id: row.id, channel: row.channel as AlertChannel, status: row.status as AlertRowStatus };
}
