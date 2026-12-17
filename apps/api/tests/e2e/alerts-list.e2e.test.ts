import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { alerts } from "@/database/schema";
import { DATABASE } from "@/database";
import { cookieValue } from "@tests/support/oauth-stub";
import { testApp } from "@tests/support/create-test-app";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

describe("alert list endpoints", () => {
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

  async function seed(userId: string, localDate: string, content: string, status = "sent"): Promise<string> {
    const [row] = await test.db
      .insert(alerts)
      .values({ userId, localDate, channel: "web", status, content, sentAt: status === "sent" ? new Date("2026-12-17T05:31:00Z") : null })
      .returning({ id: alerts.id });
    return row.id;
  }

  it("answers 403 to a list and a mark-read when the flag is off", async () => {
    await start({ ALERTS_ENABLED: "0" });
    const { cookie } = await signedIn();
    expect((await http().get("/alerts").set("Cookie", cookie)).status).toBe(403);
    expect((await http().post("/alerts/22222222-2222-4222-8222-222222222222/read").set("Cookie", cookie)).status).toBe(403);
  });

  it("lists the user's sent alerts with the unread count", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const alice = await signedIn();
    await seed(alice.userId, "2026-12-17", "Поле: вікно 08:00–11:00");
    await seed(alice.userId, "2026-12-18", "ще не надіслано", "pending");
    const res = await http().get("/alerts").set("Cookie", alice.cookie);
    expect(res.status).toBe(200);
    expect(res.body.unread).toBe(1);
    expect(res.body.alerts).toHaveLength(1);
    expect(res.body.alerts[0]).toMatchObject({ localDate: "2026-12-17", channel: "web", content: "Поле: вікно 08:00–11:00", readAt: null });
  });

  it("does not show another user's alert", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const alice = await signedIn();
    const bob = await signedIn();
    await seed(alice.userId, "2026-12-17", "тільки для Аліси");
    const res = await http().get("/alerts").set("Cookie", bob.cookie);
    expect(res.body).toEqual({ alerts: [], unread: 0 });
  });

  it("marks an alert read, keeps the first read time and drops the unread count", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const alice = await signedIn();
    const id = await seed(alice.userId, "2026-12-17", "сьогодні");
    const first = await http().post(`/alerts/${id}/read`).set("Cookie", alice.cookie);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ id, content: "сьогодні" });
    expect(first.body.readAt).not.toBeNull();
    const again = await http().post(`/alerts/${id}/read`).set("Cookie", alice.cookie);
    expect(again.body.readAt).toBe(first.body.readAt);
    const list = await http().get("/alerts").set("Cookie", alice.cookie);
    expect(list.body.unread).toBe(0);
  });

  it("answers 404 when another user tries to mark an alert read, or the id is not valid", async () => {
    await start({ ALERTS_ENABLED: "1" });
    const alice = await signedIn();
    const bob = await signedIn();
    const id = await seed(alice.userId, "2026-12-17", "приватно");
    expect((await http().post(`/alerts/${id}/read`).set("Cookie", bob.cookie)).status).toBe(404);
    expect((await http().post("/alerts/not-a-uuid/read").set("Cookie", alice.cookie)).status).toBe(404);
    expect((await http().get("/alerts").set("Cookie", alice.cookie)).body.unread).toBe(1);
  });
});
