import { Inject, Injectable } from "@nestjs/common";
import { CLOCK, type Clock } from "@/common/clock";
import { FIELDS_REPOSITORY, type FieldsRepository } from "@/modules/fields";
import { isWeatherError, WEATHER_PORT, type WeatherPort } from "@/modules/weather";
import { AlertsService } from "@/modules/alerts/AlertsService";
import { ALERT_CHANNEL_SENDERS } from "@/modules/alerts/alerts.tokens";
import { AlertLedgerRepository, type LedgerRow, type OpenDayResult } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { AlertLedgerSystemRepository } from "@/modules/alerts/repositories/AlertLedgerSystemRepository";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { dueLocalDate } from "@/modules/alerts/domain/alert-schedule";
import { buildMorningAlert } from "@/modules/alerts/domain/build-morning-alert";
import { mapWithLimit } from "@/modules/alerts/domain/map-with-limit";
import type { AlertChannel, AlertChannelSenders, AlertRowStatus, SendResult } from "@/modules/alerts/alerts.types";

export type SendStep = { kind: "final"; status: AlertRowStatus | "missing" } | { kind: "retry"; retryAfterSeconds: number };

export const FORECAST_CONCURRENCY = 4;
export const LEDGER_RETENTION_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export class ForecastPendingError extends Error {
  constructor() {
    super("forecast_unavailable");
    this.name = "ForecastPendingError";
  }
}

export type PrepareInput = { userId: string; rows: LedgerRow[]; lastAttempt: boolean };

export type PreparedRows = { claimed: Array<{ id: string; channel: AlertChannel }> };

@Injectable()
export class AlertDeliveryService {
  constructor(
    @Inject(AlertsService) private readonly alerts: AlertsService,
    @Inject(AlertSettingsRepository) private readonly settings: AlertSettingsRepository,
    @Inject(AlertLedgerRepository) private readonly ledger: AlertLedgerRepository,
    @Inject(AlertLedgerSystemRepository) private readonly system: AlertLedgerSystemRepository,
    @Inject(FIELDS_REPOSITORY) private readonly fields: FieldsRepository,
    @Inject(WEATHER_PORT) private readonly weather: WeatherPort,
    @Inject(ALERT_CHANNEL_SENDERS) private readonly senders: AlertChannelSenders,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async findDue(now: Date): Promise<string[]> {
    const candidates = await this.system.listEnabledSettings();
    return candidates.filter((candidate) => this.alerts.canUse(candidate.userId) && this.deliverable(candidate.channels).length > 0 && dueLocalDate(candidate, now) !== null).map((candidate) => candidate.userId);
  }

  async open(userId: string, now: Date): Promise<OpenDayResult> {
    const current = await this.settings.find(userId);
    if (!this.alerts.canUse(userId) || !current) return { outcome: "opted-out" };
    const channels = this.deliverable(current.channels);
    return this.ledger.openDay(userId, channels, (settings) => dueLocalDate(settings, now));
  }

  async prepare({ userId, rows, lastAttempt }: PrepareInput): Promise<PreparedRows> {
    const now = this.clock();
    const settings = await this.settings.find(userId);
    if (!settings) return { claimed: [] };
    if (!this.alerts.canUse(userId)) {
      for (const row of rows) await this.ledger.skipRow(userId, row.id, now);
      return { claimed: [] };
    }
    const list = await this.fields.list(userId);
    const forecasts = await mapWithLimit(list, FORECAST_CONCURRENCY, (field) => this.weather.getForecastAt({ name: field.name, latitude: field.lat, longitude: field.lon }));
    if (!lastAttempt && forecasts.some(isWeatherError)) throw new ForecastPendingError();
    const built = buildMorningAlert({
      locale: settings.locale,
      now,
      userTimezone: settings.timezone,
      fields: list.map((field, index) => ({ name: field.name, forecast: forecasts[index] })),
    });
    const claimed: PreparedRows["claimed"] = [];
    for (const row of rows) {
      if (!built) {
        await this.ledger.skipRow(userId, row.id, now);
        continue;
      }
      const outcome = await this.ledger.claimRow(userId, row.id, built.text, now, (stored) => dueLocalDate(stored, now));
      if (outcome === "claimed") claimed.push({ id: row.id, channel: row.channel });
    }
    return { claimed };
  }

  async send(userId: string, rowId: string): Promise<SendStep> {
    const now = this.clock();
    let row = await this.ledger.readRow(userId, rowId);
    if (!row) return { kind: "final", status: "missing" };
    if (row.status === "pending" && !this.alerts.canUse(userId)) {
      await this.ledger.skipRow(userId, rowId, now);
      return { kind: "final", status: "skipped" };
    }
    if (row.status === "pending" && row.content !== null) {
      const claim = await this.ledger.claimRow(userId, rowId, row.content, now, (stored) => dueLocalDate(stored, now));
      if (claim !== "claimed") return { kind: "final", status: claim === "skipped" ? "skipped" : row.status };
      row = { ...row, status: "sending" };
    }
    if (row.status !== "sending" || row.content === null) return { kind: "final", status: row.status };
    const sender = this.senders[row.channel];
    const result: SendResult = sender ? await sender.send({ userId, channel: row.channel, text: row.content }).catch((): SendResult => ({ outcome: "uncertain" })) : { outcome: "uncertain" };
    return this.apply(userId, row.id, row.channel, result, now);
  }

  async statusCounts(now: Date, windowMs: number): Promise<Record<AlertRowStatus, number>> {
    return this.system.countByStatus(new Date(now.getTime() - windowMs));
  }

  async cleanup(now: Date): Promise<{ stale: number; deleted: number }> {
    const stale = await this.system.expireStale(new Date(now.getTime() - DAY_MS), now);
    const cutoff = new Date(now.getTime() - LEDGER_RETENTION_DAYS * DAY_MS).toISOString().slice(0, 10);
    const deleted = await this.system.deleteBefore(cutoff);
    return { stale, deleted };
  }

  private async apply(userId: string, rowId: string, channel: AlertChannel, result: SendResult, now: Date): Promise<SendStep> {
    if (result.outcome === "retry") {
      await this.ledger.release(userId, rowId, now);
      return { kind: "retry", retryAfterSeconds: result.retryAfterSeconds };
    }
    if (result.outcome === "sent") return this.finish(userId, rowId, "sent", now);
    if (result.outcome === "uncertain") return this.finish(userId, rowId, "unknown", now);
    if (result.reason === "blocked") await this.settings.disableChannel(userId, channel, "blocked", now);
    return this.finish(userId, rowId, "failed", now);
  }

  private async finish(userId: string, rowId: string, status: "sent" | "failed" | "unknown", now: Date): Promise<SendStep> {
    await this.ledger.finish(userId, rowId, status, now);
    return { kind: "final", status };
  }

  private deliverable(channels: AlertChannel[]): AlertChannel[] {
    return channels.filter((channel) => this.senders[channel] !== undefined);
  }
}
