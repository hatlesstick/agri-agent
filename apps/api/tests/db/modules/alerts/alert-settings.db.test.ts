import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { alertSettings, users } from "@/database/schema";
import { AlertSettingsRepository } from "@/modules/alerts/repositories/AlertSettingsRepository";
import { IdentitiesRepository } from "@/modules/identity";
import { LinkRepository } from "@/modules/identity/repositories/LinkRepository";
import { PrivacyRepository } from "@/modules/privacy/repositories/PrivacyRepository";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date("2026-12-17T05:00:00Z");
const LATER = new Date("2026-12-18T05:00:00Z");
const MORNING = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: "22:00", quietTo: "07:00", channels: ["web" as const], locale: "uk" as const };
const EVENING = { enabled: true, sendAt: "10:00", timezone: "Europe/Paris", quietFrom: null, quietTo: null, channels: ["web" as const, "telegram" as const], locale: "en" as const };

describe("alert settings persistence", () => {
  let test: TestDatabase;
  let settings: AlertSettingsRepository;
  let privacy: PrivacyRepository;
  let links: LinkRepository;
  let identities: IdentitiesRepository;

  beforeAll(async () => {
    test = await testDatabase();
  });

  beforeEach(async () => {
    await test.reset();
    const handle = databaseHandle(test.db);
    settings = new AlertSettingsRepository(handle);
    privacy = new PrivacyRepository(handle);
    links = new LinkRepository(handle);
    identities = new IdentitiesRepository(handle);
  });

  afterAll(async () => {
    await test.close();
  });

  async function userFor(externalId: string, provider: "web" | "telegram" = "web"): Promise<string> {
    return (await identities.findOrCreateUser({ provider, externalId })).userId;
  }

  async function rowCount(userId: string): Promise<number> {
    return (await test.db.select().from(alertSettings).where(eq(alertSettings.userId, userId))).length;
  }

  it("saves a setting and reads it back with its channels and quiet hours", async () => {
    const alice = await userFor("alice-alert");
    await settings.save(alice, MORNING, NOW);
    const found = await settings.find(alice);
    expect(found).toEqual({ ...MORNING, channels: ["web"], updatedAt: NOW });
  });

  it("replaces the setting on a second save, keeping one row per user", async () => {
    const alice = await userFor("alice-replace");
    await settings.save(alice, MORNING, NOW);
    await settings.save(alice, EVENING, LATER);
    expect(await rowCount(alice)).toBe(1);
    expect(await settings.find(alice)).toEqual({ ...EVENING, channels: ["web", "telegram"], updatedAt: LATER });
  });

  it("removes the setting on forget and keeps the user row", async () => {
    const alice = await userFor("alice-forget");
    await settings.save(alice, MORNING, NOW);
    await privacy.forget(alice);
    expect(await rowCount(alice)).toBe(0);
    expect(await test.db.select().from(users).where(eq(users.id, alice))).toHaveLength(1);
  });

  it("keeps the target's setting when the telegram account is merged into a user who already has one", async () => {
    const target = await userFor("web-target");
    const source = await userFor("tg-source", "telegram");
    await settings.save(target, MORNING, NOW);
    await settings.save(source, EVENING, NOW);
    await links.issue(target, "hash-both", LATER, NOW);

    expect(await links.redeem("hash-both", source, NOW)).toBe("linked");
    expect(await settings.find(target)).toEqual({ ...MORNING, updatedAt: NOW });
    expect(await rowCount(source)).toBe(0);
  });

  it("moves the telegram account's setting when the target has none", async () => {
    const target = await userFor("web-empty");
    const source = await userFor("tg-only", "telegram");
    await settings.save(source, EVENING, NOW);
    await links.issue(target, "hash-move", LATER, NOW);

    expect(await links.redeem("hash-move", source, NOW)).toBe("linked");
    expect(await settings.find(target)).toEqual({ ...EVENING, channels: ["web", "telegram"], updatedAt: NOW });
    expect(await rowCount(source)).toBe(0);
  });
});
