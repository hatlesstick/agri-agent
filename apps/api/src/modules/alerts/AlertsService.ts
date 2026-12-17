import { Inject, Injectable } from "@nestjs/common";
import { API_ENV, type ApiEnv } from "@/config";
import { CLOCK, type Clock } from "@/common/clock";
import { IDENTITIES_REPOSITORY, type IdentitiesPort } from "@/modules/identity";
import { AlertSettingsRepository, type StoredAlertSettings } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { DEFAULT_ALERT_SETTINGS, isValidTimeZone } from "@/modules/alerts/domain/alert-time";
import { ALERT_LIST_LIMIT, type AlertItem, type AlertList, type AlertSettings } from "@agri/shared/contracts";

function settingsOf({ enabled, sendAt, timezone, quietFrom, quietTo, channels, locale }: StoredAlertSettings): AlertSettings {
  return { enabled, sendAt, timezone, quietFrom, quietTo, channels, locale };
}

export type SaveAlertSettingsResult = { ok: true; settings: AlertSettings } | { ok: false; error: "invalid_timezone" | "telegram_not_linked" };

@Injectable()
export class AlertsService {
  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(AlertSettingsRepository) private readonly repository: AlertSettingsRepository,
    @Inject(IDENTITIES_REPOSITORY) private readonly identities: IdentitiesPort,
    @Inject(CLOCK) private readonly clock: Clock,
    @Inject(AlertLedgerRepository) private readonly ledger: AlertLedgerRepository,
  ) {}

  async list(userId: string): Promise<AlertList> {
    const [alerts, unread] = await Promise.all([this.ledger.listSent(userId, ALERT_LIST_LIMIT), this.ledger.countUnread(userId)]);
    return { alerts, unread };
  }

  markRead(userId: string, alertId: string): Promise<AlertItem | null> {
    return this.ledger.markRead(userId, alertId, this.clock());
  }

  canUse(userId: string): boolean {
    return this.env.ALERTS_ENABLED || this.env.ALERTS_REHEARSAL_USER_IDS.includes(userId);
  }

  async get(userId: string): Promise<AlertSettings> {
    const stored = await this.repository.find(userId);
    if (!stored) return { ...DEFAULT_ALERT_SETTINGS, channels: [...DEFAULT_ALERT_SETTINGS.channels] };
    return settingsOf(stored);
  }

  async save(userId: string, input: AlertSettings): Promise<SaveAlertSettingsResult> {
    if (!isValidTimeZone(input.timezone)) return { ok: false, error: "invalid_timezone" };
    if (input.channels.includes("telegram")) {
      const providers = await this.identities.listProviders(userId);
      if (!providers.includes("telegram")) return { ok: false, error: "telegram_not_linked" };
    }
    const stored = await this.repository.save(userId, input, this.clock());
    return { ok: true, settings: settingsOf(stored) };
  }
}
