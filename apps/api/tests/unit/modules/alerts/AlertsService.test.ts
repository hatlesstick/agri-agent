import { describe, expect, it, vi } from "vitest";
import { AlertsService } from "@/modules/alerts/AlertsService";
import type { AlertSettingsRepository, StoredAlertSettings } from "@/modules/alerts/repositories/AlertSettingsRepository";
import type { IdentitiesPort } from "@/modules/identity";
import type { ApiEnv } from "@/config";
import type { AlertSettings } from "@agri/shared/contracts";

const USER = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-12-17T05:00:00Z");
const SETTINGS: AlertSettings = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web"], locale: "uk" };

function env(overrides: Partial<ApiEnv> = {}): ApiEnv {
  return { ALERTS_ENABLED: false, ALERTS_REHEARSAL_USER_IDS: [], ...overrides } as ApiEnv;
}

function repository(stored: StoredAlertSettings | null = null) {
  const save = vi.fn(async (_userId: string, settings: AlertSettings, now: Date): Promise<StoredAlertSettings> => ({ ...settings, updatedAt: now }));
  const fake = { find: vi.fn(async () => stored), save } as unknown as AlertSettingsRepository;
  return { fake, save };
}

function identities(providers: string[] = []): IdentitiesPort {
  return { listProviders: vi.fn(async () => providers) } as unknown as IdentitiesPort;
}

describe("AlertsService", () => {
  it("allows the flag holder and rehearsal users only", () => {
    const { fake } = repository();
    expect(new AlertsService(env({ ALERTS_ENABLED: true }), fake, identities(), () => NOW, {} as never).canUse(USER)).toBe(true);
    expect(new AlertsService(env({ ALERTS_REHEARSAL_USER_IDS: [USER] }), fake, identities(), () => NOW, {} as never).canUse(USER)).toBe(true);
    expect(new AlertsService(env(), fake, identities(), () => NOW, {} as never).canUse(USER)).toBe(false);
  });

  it("returns defaults with web only and off when nothing is stored", async () => {
    const { fake } = repository(null);
    const settings = await new AlertsService(env(), fake, identities(), () => NOW, {} as never).get(USER);
    expect(settings).toEqual({ enabled: false, sendAt: "07:00", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web"], locale: "uk" });
  });

  it("strips updatedAt from a stored setting", async () => {
    const { fake } = repository({ ...SETTINGS, updatedAt: NOW });
    expect(await new AlertsService(env(), fake, identities(), () => NOW, {} as never).get(USER)).toEqual(SETTINGS);
  });

  it("refuses an unknown time zone without saving", async () => {
    const { fake, save } = repository();
    const result = await new AlertsService(env(), fake, identities(), () => NOW, {} as never).save(USER, { ...SETTINGS, timezone: "Mars/Olympus" });
    expect(result).toEqual({ ok: false, error: "invalid_timezone" });
    expect(save).not.toHaveBeenCalled();
  });

  it("refuses the telegram channel without a linked Telegram identity", async () => {
    const { fake, save } = repository();
    const result = await new AlertsService(env(), fake, identities(["web"]), () => NOW, {} as never).save(USER, { ...SETTINGS, channels: ["telegram"] });
    expect(result).toEqual({ ok: false, error: "telegram_not_linked" });
    expect(save).not.toHaveBeenCalled();
  });

  it("saves with the clock time and returns the settings", async () => {
    const { fake, save } = repository();
    const result = await new AlertsService(env(), fake, identities(["telegram"]), () => NOW, {} as never).save(USER, { ...SETTINGS, channels: ["telegram"] });
    expect(result).toEqual({ ok: true, settings: { ...SETTINGS, channels: ["telegram"] } });
    expect(save).toHaveBeenCalledWith(USER, { ...SETTINGS, channels: ["telegram"] }, NOW);
  });
});
