import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { IdentitiesRepository } from "@/modules/identity";
import { LinkRepository } from "@/modules/identity/repositories/LinkRepository";
import { hashLinkCode, newLinkCode } from "@/modules/identity/link/link-code";
import { FieldsRepository } from "@/modules/fields";
import { UsageRepository } from "@/modules/usage/repositories/UsageRepository";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-04T12:00:00.000Z");
const LATER = new Date("2026-12-04T12:05:00.000Z");
const PAST = new Date("2026-12-04T11:00:00.000Z");
const FUTURE = new Date("2026-12-04T12:10:00.000Z");
const FIELD = { crop: "wheat", lat: 45.76, lon: 4.84, areaHa: "12.50", notes: null };

describe("account link", () => {
  let test: TestDatabase;
  let links: LinkRepository;
  let fields: FieldsRepository;
  let usage: UsageRepository;
  let identities: IdentitiesRepository;
  let web: string;
  let telegram: string;

  beforeAll(async () => {
    test = await testDatabase();
    links = new LinkRepository(databaseHandle(test.db));
    fields = new FieldsRepository(databaseHandle(test.db));
    usage = new UsageRepository(databaseHandle(test.db));
    identities = new IdentitiesRepository(databaseHandle(test.db));
  });

  beforeEach(async () => {
    await test.reset();
    web = (await identities.findOrCreateUser({ provider: "web", externalId: "web-link" })).userId;
    telegram = (await identities.findOrCreateUser({ provider: "telegram", externalId: "555" })).userId;
  });

  afterAll(async () => {
    await test.close();
  });

  it("moves the Telegram user's fields, usage and identity to the web account, and keeps both names unique", async () => {
    await fields.create(web, { ...FIELD, name: "Wheat near Lyon" });
    await fields.create(telegram, { ...FIELD, name: "Wheat near Lyon" });
    await fields.create(telegram, { ...FIELD, name: "Barley near Berlin" });
    await usage.add(web, "2026-12-04", { inputTokens: 100, outputTokens: 10 });
    await usage.add(telegram, "2026-12-04", { inputTokens: 50, outputTokens: 5 });
    const code = newLinkCode();
    await links.issue(web, hashLinkCode(code), FUTURE, NOW);

    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("linked");

    const mine = (await fields.list(web)).map((field) => field.name).sort();
    expect(mine).toEqual(["Barley near Berlin", "Wheat near Lyon", "Wheat near Lyon (Telegram)"]);
    expect(await fields.list(telegram)).toEqual([]);
    expect(await usage.totalTokens(web, "2026-12-04")).toBe(165);
    expect(await identities.findUserId("telegram", "555")).toBe(web);
  });

  it("accepts a code only once", async () => {
    const code = newLinkCode();
    await links.issue(web, hashLinkCode(code), FUTURE, NOW);
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("linked");
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("invalid");
  });

  it("refuses an expired code and changes nothing", async () => {
    const code = newLinkCode();
    await links.issue(web, hashLinkCode(code), PAST, NOW);
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("invalid");
    expect(await identities.findUserId("telegram", "555")).toBe(telegram);
  });

  it("refuses to merge a Telegram account that has another sign-in, and moves nothing", async () => {
    await identities.attach(telegram, "google", "google-sub-1");
    await fields.create(telegram, { ...FIELD, name: "Barley near Berlin" });
    const code = newLinkCode();
    await links.issue(web, hashLinkCode(code), FUTURE, NOW);
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("not_mergeable");
    expect(await identities.findUserId("google", "google-sub-1")).toBe(telegram);
    expect(await identities.findUserId("telegram", "555")).toBe(telegram);
    expect((await fields.list(telegram)).map((field) => field.name)).toEqual(["Barley near Berlin"]);
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("not_mergeable");
  });

  it("reports the same user when the code belongs to the account already linked", async () => {
    const code = newLinkCode();
    await links.issue(telegram, hashLinkCode(code), FUTURE, NOW);
    expect(await links.redeem(hashLinkCode(code), telegram, LATER)).toBe("same_user");
  });
});
