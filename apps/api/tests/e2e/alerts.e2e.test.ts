import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DATABASE } from "@/database";
import { cookieValue } from "@tests/support/oauth-stub";
import { testApp } from "@tests/support/create-test-app";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const SETTINGS = { enabled: true, sendAt: "07:30", timezone: "Europe/Kyiv", quietFrom: "22:00", quietTo: "07:00", channels: ["web"], locale: "uk" };

describe("alert settings endpoints", () => {
  let test: TestDatabase;
  let app: NestExpressApplication | undefined;

  beforeEach(async () => {
    test = await testDatabase();
    await test.reset();
  });

  afterEach(async () => {
    await app?.close();
    app = undefined;
    await test.close();
  });

  async function start(env: Record<string, string> = {}): Promise<void> {
    app = await testApp([{ token: DATABASE, useValue: databaseHandle(test.db) }], env);
  }

  const http = () => request(app!.getHttpServer());

  async function signedIn(): Promise<{ cookie: string; userId: string }> {
    const first = await http().get("/session");
    return { cookie: cookieValue(first.headers["set-cookie"], "__Host-agri_session") ?? "", userId: first.body.userId };
  }

  it("answers 403 to a user when the feature flag is off", async () => {
    await start({ ALERTS_ENABLED: "0" });
    const { cookie } = await signedIn();
    const res = await http().get("/alerts/settings").set("Cookie", cookie);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe("forbidden");
  });

  it("lets a rehearsal user in while the flag is off", async () => {
    const probe = await testApp([{ token: DATABASE, useValue: databaseHandle(test.db) }], { ALERTS_ENABLED: "0" });
    const first = await request(probe.getHttpServer()).get("/session");
    await probe.close();
    const userId: string = first.body.userId;
    const cookie = cookieValue(first.headers["set-cookie"], "__Host-agri_session") ?? "";
    await start({ ALERTS_ENABLED: "0", ALERTS_REHEARSAL_USER_IDS: userId });
    const res = await http().get("/alerts/settings").set("Cookie", cookie);
    expect(res.status).toBe(200);
  });

  it("returns defaults until the user saves, then the saved setting", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const { cookie } = await signedIn();
    const before = await http().get("/alerts/settings").set("Cookie", cookie);
    expect(before.status).toBe(200);
    expect(before.body).toMatchObject({ enabled: false, sendAt: "07:00", channels: ["web"], locale: "uk" });

    const saved = await http().put("/alerts/settings").set("Cookie", cookie).send(SETTINGS);
    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(SETTINGS);

    const after = await http().get("/alerts/settings").set("Cookie", cookie);
    expect(after.body).toEqual(SETTINGS);
  });

  it("keeps one user's setting away from another user", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const alice = await signedIn();
    const bob = await signedIn();
    await http().put("/alerts/settings").set("Cookie", alice.cookie).send(SETTINGS);
    const res = await http().get("/alerts/settings").set("Cookie", bob.cookie);
    expect(res.body.enabled).toBe(false);
  });

  it.each([
    ["send_at outside the morning range", { sendAt: "12:00" }],
    ["send_at off the 15-minute step", { sendAt: "07:10" }],
    ["quiet hours with one bound", { quietTo: null }],
    ["an unknown locale", { locale: "de" }],
  ])("rejects %s with invalid_request", async (_label, patch) => {
    await start({ ALERTS_ENABLED: "1" });
    const { cookie } = await signedIn();
    const res = await http().put("/alerts/settings").set("Cookie", cookie).send({ ...SETTINGS, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("invalid_request");
  });

  it("rejects an unknown time zone with a detail", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const { cookie } = await signedIn();
    const res = await http().put("/alerts/settings").set("Cookie", cookie).send({ ...SETTINGS, timezone: "Mars/Olympus" });
    expect(res.status).toBe(400);
    expect(res.body.detail).toBe("timezone is not a valid IANA zone");
  });

  it("refuses the telegram channel until a Telegram account is linked", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const { cookie } = await signedIn();
    const res = await http().put("/alerts/settings").set("Cookie", cookie).send({ ...SETTINGS, channels: ["telegram"] });
    expect(res.status).toBe(400);
    expect(res.body.detail).toBe("the telegram channel needs a linked Telegram account");
  });
});
