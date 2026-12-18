import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { alerts, auditLog } from "@/database/schema";
import { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { IdentitiesRepository } from "@/modules/identity";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-18T05:40:00Z");
const SETTINGS = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web" as const, "telegram" as const], locale: "uk" as const };

describe("alert Telegram delivery state", () => {
  let test: TestDatabase;
  let settings: AlertSettingsRepository;
  let ledger: AlertLedgerRepository;
  let identities: IdentitiesRepository;

  beforeAll(async () => {
    test = await testDatabase();
  });

  beforeEach(async () => {
    await test.reset();
    const handle = databaseHandle(test.db);
    settings = new AlertSettingsRepository(handle);
    ledger = new AlertLedgerRepository(handle);
    identities = new IdentitiesRepository(handle);
  });

  afterAll(async () => {
    await test.close();
  });

  it("switches the Telegram channel off, keeps web, and audits it", async () => {
    const alice = (await identities.findOrCreateUser({ provider: "web", externalId: "tg-block-web" })).userId;
    await settings.save(alice, SETTINGS, NOW);
    await settings.disableChannel(alice, "telegram", "blocked", NOW);
    expect((await settings.find(alice))?.channels).toEqual(["web"]);
    const [entry] = await test.db.select().from(auditLog).where(eq(auditLog.userId, alice));
    expect(entry).toMatchObject({ actor: "system", action: "alert.channel_disabled", payload: { channel: "telegram", reason: "blocked" } });
  });

  it("falls back to web when Telegram was the only channel", async () => {
    const bob = (await identities.findOrCreateUser({ provider: "telegram", externalId: "tg-only" })).userId;
    await settings.save(bob, { ...SETTINGS, channels: ["telegram"] }, NOW);
    await settings.disableChannel(bob, "telegram", "blocked", NOW);
    expect((await settings.find(bob))?.channels).toEqual(["web"]);
  });

  it("does nothing when the channel is already off", async () => {
    const carol = (await identities.findOrCreateUser({ provider: "web", externalId: "tg-noop" })).userId;
    await settings.save(carol, { ...SETTINGS, channels: ["web"] }, NOW);
    await settings.disableChannel(carol, "telegram", "blocked", NOW);
    expect(await test.db.select().from(auditLog).where(eq(auditLog.userId, carol))).toHaveLength(0);
  });

  it("puts a sending row back to pending for a retry and keeps its content", async () => {
    const dana = (await identities.findOrCreateUser({ provider: "web", externalId: "tg-release" })).userId;
    await settings.save(dana, SETTINGS, NOW);
    const [row] = await test.db.insert(alerts).values({ userId: dana, localDate: "2026-12-18", channel: "telegram", status: "sending", content: "текст" }).returning({ id: alerts.id });
    await ledger.release(dana, row.id, NOW);
    expect(await ledger.readRow(dana, row.id)).toMatchObject({ status: "pending", content: "текст" });
  });

  it("returns the newest Telegram identity of a user", async () => {
    const eve = (await identities.findOrCreateUser({ provider: "telegram", externalId: "tg-old" })).userId;
    await identities.attach(eve, "telegram", "tg-new");
    const external = await identities.findExternalId(eve, "telegram");
    expect(external).toBe("tg-new");
    expect(await identities.findExternalId(eve, "github")).toBeNull();
  });
});
