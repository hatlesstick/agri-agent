import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { AlertLedgerSystemRepository } from "@/modules/alerts/repositories/AlertLedgerSystemRepository";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { dueLocalDate } from "@/modules/alerts/domain/alert-schedule";
import { IdentitiesRepository } from "@/modules/identity";
import { LinkRepository } from "@/modules/identity/repositories/LinkRepository";
import { PrivacyRepository } from "@/modules/privacy/repositories/PrivacyRepository";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-17T05:40:00Z");
const LATER = new Date("2026-12-17T12:00:00Z");
const SETTINGS = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web" as const], locale: "uk" as const };
const decide = (settings: Parameters<typeof dueLocalDate>[0]) => dueLocalDate(settings, NOW);

describe("alert ledger", () => {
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

  async function userWithSettings(externalId: string, value = SETTINGS): Promise<string> {
    const userId = (await identities.findOrCreateUser({ provider: "web", externalId })).userId;
    await settings.save(userId, value, NOW);
    return userId;
  }

  it("creates one pending row per channel and no more on a second open the same day", async () => {
    const alice = await userWithSettings("ledger-once");
    const first = await ledger.openDay(alice, ["web"], decide);
    const second = await ledger.openDay(alice, ["web"], decide);
    expect(first).toMatchObject({ outcome: "open", localDate: "2026-12-17" });
    expect(second).toMatchObject({ outcome: "open", rows: [{ channel: "web", status: "pending" }] });
    expect(await ledger.countRows(alice)).toBe(1);
  });

  it("creates no rows for an opted-out user or outside the window", async () => {
    const off = await userWithSettings("ledger-off", { ...SETTINGS, enabled: false });
    expect(await ledger.openDay(off, ["web"], decide)).toEqual({ outcome: "opted-out" });
    const late = await userWithSettings("ledger-late");
    expect(await ledger.openDay(late, ["web"], (settingsValue) => dueLocalDate(settingsValue, LATER))).toEqual({ outcome: "not-due" });
    expect(await ledger.countRows(off)).toBe(0);
    expect(await ledger.countRows(late)).toBe(0);
  });

  it("does not recreate rows for a user who forgot their data mid-run", async () => {
    const alice = await userWithSettings("ledger-forget");
    await new PrivacyRepository(databaseHandle(test.db)).forget(alice);
    expect(await ledger.openDay(alice, ["web"], decide)).toEqual({ outcome: "opted-out" });
    expect(await ledger.countRows(alice)).toBe(0);
  });

  it("claims a pending row once and turns a row left in sending into unknown", async () => {
    const alice = await userWithSettings("ledger-claim");
    const opened = await ledger.openDay(alice, ["web"], decide);
    if (opened.outcome !== "open") throw new Error("expected open");
    const rowId = opened.rows[0].id;
    expect(await ledger.claimRow(alice, rowId, "текст", NOW, decide)).toBe("claimed");
    expect(await ledger.claimRow(alice, rowId, "текст", NOW, decide)).toBe("uncertain");
    expect((await ledger.readRow(alice, rowId))?.status).toBe("unknown");
    expect(await ledger.claimRow(alice, rowId, "текст", NOW, decide)).toBe("final");
  });

  it("skips a pending row when the user opted out before the claim", async () => {
    const alice = await userWithSettings("ledger-optout-claim");
    const opened = await ledger.openDay(alice, ["web"], decide);
    if (opened.outcome !== "open") throw new Error("expected open");
    await settings.save(alice, { ...SETTINGS, enabled: false }, NOW);
    expect(await ledger.claimRow(alice, opened.rows[0].id, "текст", NOW, decide)).toBe("skipped");
    expect((await ledger.readRow(alice, opened.rows[0].id))?.status).toBe("skipped");
  });

  it("finishes a sent row with its time and keeps other users' rows out of reach", async () => {
    const alice = await userWithSettings("ledger-finish-a");
    const bob = await userWithSettings("ledger-finish-b");
    const opened = await ledger.openDay(alice, ["web"], decide);
    if (opened.outcome !== "open") throw new Error("expected open");
    await ledger.claimRow(alice, opened.rows[0].id, "текст", NOW, decide);
    expect(await ledger.readRow(bob, opened.rows[0].id)).toBeNull();
    await ledger.finish(alice, opened.rows[0].id, "sent", LATER);
    expect(await ledger.readRow(alice, opened.rows[0].id)).toMatchObject({ status: "sent", content: "текст" });
  });

  it("removes rows on forget", async () => {
    const alice = await userWithSettings("ledger-forget-rows");
    await ledger.openDay(alice, ["web"], decide);
    await new PrivacyRepository(databaseHandle(test.db)).forget(alice);
    expect(await ledger.countRows(alice)).toBe(0);
  });

  it("moves rows on account merge and keeps the target's row when both have one for the day", async () => {
    const target = await userWithSettings("merge-target");
    await ledger.openDay(target, ["web"], decide);
    const source = (await identities.findOrCreateUser({ provider: "telegram", externalId: "merge-source-tg" })).userId;
    await settings.save(source, SETTINGS, NOW);
    await ledger.openDay(source, ["web"], decide);
    const links = new LinkRepository(databaseHandle(test.db));
    await links.issue(target, "hash-merge-both", LATER, NOW);
    expect(await links.redeem("hash-merge-both", source, NOW)).toBe("linked");
    expect(await ledger.countRows(source)).toBe(0);
    expect(await ledger.countRows(target)).toBe(1);
  });

  it("counts rows by status for the window without any user data", async () => {
    const alice = await userWithSettings("ledger-counts");
    const opened = await ledger.openDay(alice, ["web"], decide);
    if (opened.outcome !== "open") throw new Error("expected open");
    await ledger.claimRow(alice, opened.rows[0].id, "текст", NOW, decide);
    await ledger.finish(alice, opened.rows[0].id, "sent", LATER);
    const system = new AlertLedgerSystemRepository(databaseHandle(test.db));
    const counts = await system.countByStatus(new Date(LATER.getTime() - 1000));
    expect(counts).toEqual({ pending: 0, sending: 0, sent: 1, failed: 0, unknown: 0, skipped: 0 });
    expect(await system.countByStatus(new Date(LATER.getTime() + 1000))).toMatchObject({ sent: 0 });
  });

  it("expires old pending rows and deletes history past retention", async () => {
    const alice = await userWithSettings("ledger-cleanup");
    await ledger.openDay(alice, ["web"], decide);
    const system = new AlertLedgerSystemRepository(databaseHandle(test.db));
    expect(await system.expireStale(new Date(Date.now() + 60_000), LATER)).toBe(1);
    expect(await system.deleteBefore("2026-12-18")).toBe(1);
    expect(await ledger.countRows(alice)).toBe(0);
  });
});
