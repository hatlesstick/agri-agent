import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { alerts } from "@/database/schema";
import { AlertLedgerRepository } from "@/modules/alerts/repositories/AlertLedgerRepository";
import { IdentitiesRepository } from "@/modules/identity";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const SENT_AT = new Date("2026-12-17T05:31:00Z");
const READ_AT = new Date("2026-12-17T09:00:00Z");
const LATER = new Date("2026-12-17T10:00:00Z");

describe("alert list and read state", () => {
  let test: TestDatabase;
  let ledger: AlertLedgerRepository;
  let identities: IdentitiesRepository;

  beforeAll(async () => {
    test = await testDatabase();
  });

  beforeEach(async () => {
    await test.reset();
    ledger = new AlertLedgerRepository(databaseHandle(test.db));
    identities = new IdentitiesRepository(databaseHandle(test.db));
  });

  afterAll(async () => {
    await test.close();
  });

  async function userId(externalId: string): Promise<string> {
    return (await identities.findOrCreateUser({ provider: "web", externalId })).userId;
  }

  async function insert(user: string, localDate: string, status: string, content: string | null, sentAt: Date | null) {
    const [row] = await test.db
      .insert(alerts)
      .values({ userId: user, localDate, channel: "web", status, content, sentAt })
      .returning({ id: alerts.id });
    return row.id;
  }

  it("lists only sent alerts with their content, newest first", async () => {
    const alice = await userId("list-order");
    await insert(alice, "2026-12-16", "sent", "вчора", new Date("2026-12-16T05:31:00Z"));
    await insert(alice, "2026-12-17", "sent", "сьогодні", SENT_AT);
    await insert(alice, "2026-12-18", "pending", null, null);
    await insert(alice, "2026-12-15", "failed", null, null);
    const list = await ledger.listSent(alice, 30);
    expect(list.map((item) => item.content)).toEqual(["сьогодні", "вчора"]);
    expect(list[0]).toMatchObject({ localDate: "2026-12-17", channel: "web", sentAt: SENT_AT.toISOString(), readAt: null });
  });

  it("counts unread sent alerts only", async () => {
    const alice = await userId("list-unread");
    await insert(alice, "2026-12-16", "sent", "a", SENT_AT);
    await insert(alice, "2026-12-17", "sent", "b", SENT_AT);
    await insert(alice, "2026-12-18", "unknown", null, null);
    expect(await ledger.countUnread(alice)).toBe(2);
  });

  it("marks an alert read once and keeps the first read time", async () => {
    const alice = await userId("list-read");
    const id = await insert(alice, "2026-12-17", "sent", "сьогодні", SENT_AT);
    const first = await ledger.markRead(alice, id, READ_AT);
    const second = await ledger.markRead(alice, id, LATER);
    expect(first?.readAt).toBe(READ_AT.toISOString());
    expect(second?.readAt).toBe(READ_AT.toISOString());
    expect(await ledger.countUnread(alice)).toBe(0);
  });

  it("does not show or mark another user's alert", async () => {
    const alice = await userId("list-owner");
    const bob = await userId("list-other");
    const id = await insert(alice, "2026-12-17", "sent", "приватно", SENT_AT);
    expect(await ledger.listSent(bob, 30)).toEqual([]);
    expect(await ledger.markRead(bob, id, READ_AT)).toBeNull();
    expect(await ledger.countUnread(alice)).toBe(1);
  });

  it("does not mark a row that was never sent", async () => {
    const alice = await userId("list-pending");
    const id = await insert(alice, "2026-12-17", "pending", null, null);
    expect(await ledger.markRead(alice, id, READ_AT)).toBeNull();
  });
});
