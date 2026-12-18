import { describe, expect, it, vi } from "vitest";
import { AlertDeliveryService, ForecastPendingError } from "@/modules/alerts/AlertDeliveryService";
import type { AlertsService } from "@/modules/alerts/AlertsService";
import type { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import type { AlertLedgerSystemRepository } from "@/modules/alerts/repositories/AlertLedgerSystemRepository";
import type { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import type { FieldsRepository } from "@/modules/fields";
import type { WeatherPort } from "@/modules/weather";
import type { AlertChannelSender, AlertChannelSenders } from "@/modules/alerts/alerts.types";

const USER = "11111111-1111-4111-8111-111111111111";
const NOW = new Date("2026-12-17T05:40:00Z");
const SETTINGS = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web" as const], locale: "uk" as const, updatedAt: NOW };
const FIELD = { id: "f1", userId: USER, name: "Північне", lat: 50.4, lon: 30.5, crop: null, areaHa: null, notes: null, createdAt: NOW, updatedAt: NOW };
const ROW = { id: "22222222-2222-4222-8222-222222222222", channel: "web" as const, status: "pending" as const };

function build(overrides: { canUse?: boolean; settings?: typeof SETTINGS | null; weather?: unknown; senders?: AlertChannelSenders; claim?: string } = {}) {
  const alerts = { canUse: vi.fn(() => overrides.canUse ?? true) } as unknown as AlertsService;
  const settings = { find: vi.fn(async () => (overrides.settings === undefined ? SETTINGS : overrides.settings)), disableChannel: vi.fn(async () => undefined) };
  const ledger = {
    claimRow: vi.fn<(...args: unknown[]) => Promise<string>>(async () => overrides.claim ?? "claimed"),
    skipRow: vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined),
    readRow: vi.fn<(...args: unknown[]) => Promise<{ id: string; channel: string; status: string; content: string | null } | null>>(async () => ({ ...ROW, status: "sending", content: "текст" })),
    finish: vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined),
    release: vi.fn<(...args: unknown[]) => Promise<void>>(async () => undefined),
  };
  const system = { listEnabledSettings: vi.fn(async () => [{ ...SETTINGS, userId: USER }]) };
  const fields = { list: vi.fn(async () => [FIELD]) } as unknown as FieldsRepository;
  const weather = { getForecastAt: vi.fn(async () => overrides.weather ?? { error: "weather_unavailable" }) } as unknown as WeatherPort;
  const senders: AlertChannelSenders = overrides.senders ?? { web: { send: vi.fn(async () => ({ outcome: "sent" as const })) } };
  const service = new AlertDeliveryService(alerts, settings as unknown as AlertSettingsRepository, ledger as unknown as AlertLedgerRepository, system as unknown as AlertLedgerSystemRepository, fields, weather, senders, () => NOW);
  return { service, ledger, system, settings, weather, senders };
}

describe("AlertDeliveryService.findDue", () => {
  it("returns only users with a due window, a deliverable channel and the flag", async () => {
    const { service } = build();
    expect(await service.findDue(NOW)).toEqual([USER]);
    expect(await service.findDue(new Date("2026-12-17T10:00:00Z"))).toEqual([]);
  });

  it("skips users whose channels have no sender yet", async () => {
    const { service, system } = build({ senders: {} });
    system.listEnabledSettings.mockResolvedValueOnce([{ ...SETTINGS, userId: USER }]);
    expect(await service.findDue(NOW)).toEqual([]);
  });
});

describe("AlertDeliveryService.open", () => {
  it("reports opted-out without touching rows when the flag does not allow the user", async () => {
    const { service, ledger } = build({ canUse: false });
    expect(await service.open(USER, NOW)).toEqual({ outcome: "opted-out" });
    expect(ledger.claimRow).not.toHaveBeenCalled();
  });
});

describe("AlertDeliveryService.prepare", () => {
  it("skips the rows without fetching forecasts when the feature flag is off", async () => {
    const { service, ledger, weather } = build({ canUse: false });
    const result = await service.prepare({ userId: USER, rows: [ROW], lastAttempt: true });
    expect(result.claimed).toEqual([]);
    expect(ledger.skipRow).toHaveBeenCalledWith(USER, ROW.id, NOW);
    expect(weather.getForecastAt).not.toHaveBeenCalled();
  });

  it("asks for a retry while a forecast is unavailable and it is not the last attempt", async () => {
    const { service, ledger } = build();
    await expect(service.prepare({ userId: USER, rows: [ROW], lastAttempt: false })).rejects.toBeInstanceOf(ForecastPendingError);
    expect(ledger.claimRow).not.toHaveBeenCalled();
  });

  it("sends the digest with the unavailable field marked on the last attempt", async () => {
    const { service, ledger } = build();
    const result = await service.prepare({ userId: USER, rows: [ROW], lastAttempt: true });
    expect(result.claimed).toEqual([{ id: ROW.id, channel: "web" }]);
    const text = ledger.claimRow.mock.calls[0][2] as string;
    expect(text).toContain("Північне");
  });

  it("skips rows when the user has no fields", async () => {
    const { service, ledger } = build();
    (service as unknown as { fields: { list: () => Promise<unknown[]> } }).fields.list = async () => [];
    const result = await service.prepare({ userId: USER, rows: [ROW], lastAttempt: true });
    expect(result.claimed).toEqual([]);
    expect(ledger.skipRow).toHaveBeenCalledWith(USER, ROW.id, NOW);
  });

  it("does not count rows that were skipped at claim time", async () => {
    const { service } = build({ weather: { error: "weather_unavailable" }, claim: "skipped" });
    const result = await service.prepare({ userId: USER, rows: [ROW], lastAttempt: true });
    expect(result.claimed).toEqual([]);
  });
});

describe("AlertDeliveryService.send", () => {
  it("records a sent result as the final status", async () => {
    const { service, ledger, senders } = build();
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "sent" });
    expect(senders.web?.send).toHaveBeenCalledWith({ userId: USER, channel: "web", text: "текст" });
    expect(ledger.finish).toHaveBeenCalledWith(USER, ROW.id, "sent", NOW);
  });

  it("marks an exception from the sender as unknown and never resends", async () => {
    const failing: AlertChannelSender = { send: vi.fn(async () => { throw new Error("timeout"); }) };
    const { service, ledger } = build({ senders: { web: failing } });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "unknown" });
    expect(ledger.finish).toHaveBeenCalledWith(USER, ROW.id, "unknown", NOW);
  });

  it("does not send a row that is no longer claimed", async () => {
    const { service, ledger, senders } = build();
    ledger.readRow.mockResolvedValueOnce({ ...ROW, status: "sent", content: "текст" });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "sent" });
    expect(senders.web?.send).not.toHaveBeenCalled();
  });

  it("skips a pending row when the feature flag is switched off before the send", async () => {
    const { service, ledger, senders } = build({ canUse: false });
    ledger.readRow.mockResolvedValueOnce({ ...ROW, status: "pending", content: "текст" });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "skipped" });
    expect(ledger.skipRow).toHaveBeenCalledWith(USER, ROW.id, NOW);
    expect(ledger.claimRow).not.toHaveBeenCalled();
    expect(senders.web?.send).not.toHaveBeenCalled();
  });

  it("marks a rejected message failed without disabling the channel", async () => {
    const { service, ledger, settings } = build({ senders: { web: { send: async () => ({ outcome: "failed", reason: "rejected" }) } } });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "failed" });
    expect(ledger.finish).toHaveBeenCalledWith(USER, ROW.id, "failed", NOW);
    expect(settings.disableChannel).not.toHaveBeenCalled();
  });

  it("disables the channel and audits it when the recipient blocked the bot", async () => {
    const blocked = { send: async () => ({ outcome: "failed" as const, reason: "blocked" as const }) };
    const { service, settings, ledger } = build({ senders: { web: blocked }, settings: SETTINGS });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "failed" });
    expect(settings.disableChannel).toHaveBeenCalledWith(USER, "web", "blocked", NOW);
    expect(ledger.finish).toHaveBeenCalledWith(USER, ROW.id, "failed", NOW);
  });

  it("releases the row and asks for a retry after a rate limit", async () => {
    const limited = { send: async () => ({ outcome: "retry" as const, retryAfterSeconds: 30 }) };
    const { service, ledger } = build({ senders: { web: limited } });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "retry", retryAfterSeconds: 30 });
    expect(ledger.release).toHaveBeenCalledWith(USER, ROW.id, NOW);
    expect(ledger.finish).not.toHaveBeenCalled();
  });

  it("claims a released row again before the retry sends it", async () => {
    const { service, ledger, senders } = build();
    ledger.readRow.mockResolvedValueOnce({ ...ROW, status: "pending", content: "текст" });
    ledger.claimRow.mockResolvedValueOnce("claimed");
    ledger.readRow.mockResolvedValueOnce({ ...ROW, status: "pending", content: "текст" });
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "sent" });
    expect(ledger.claimRow).toHaveBeenCalledWith(USER, ROW.id, "текст", NOW, expect.any(Function));
    expect(senders.web?.send).toHaveBeenCalledOnce();
  });

  it("does not send a released row whose window has closed", async () => {
    const { service, ledger, senders } = build();
    ledger.readRow.mockResolvedValueOnce({ ...ROW, status: "pending", content: "текст" });
    ledger.claimRow.mockResolvedValueOnce("skipped");
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "skipped" });
    expect(senders.web?.send).not.toHaveBeenCalled();
  });

  it("marks a row that is not there as missing", async () => {
    const { service, ledger } = build();
    ledger.readRow.mockResolvedValueOnce(null);
    expect(await service.send(USER, ROW.id)).toEqual({ kind: "final", status: "missing" });
  });
});
