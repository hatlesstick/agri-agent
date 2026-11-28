import type { NestExpressApplication } from "@nestjs/platform-express";
import { sql } from "drizzle-orm";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DATABASE } from "@/database";
import { FIELDS_REPOSITORY } from "@/modules/fields";
import { cookieValue } from "@tests/support/oauth-stub";
import { testApp } from "@tests/support/create-test-app";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const WHEAT = { name: "Wheat near Lyon", crop: "wheat", lat: 45.76, lon: 4.84, areaHa: "12.50", notes: null };

describe("PATCH /fields/:id", () => {
  let test: TestDatabase;
  let app: NestExpressApplication;

  beforeEach(async () => {
    test = await testDatabase();
    await test.reset();
    app = await testApp([{ token: DATABASE, useValue: databaseHandle(test.db) }]);
  });

  afterEach(async () => {
    await app.close();
    await test.close();
  });

  const http = () => request(app.getHttpServer());

  async function signedIn(): Promise<{ cookie: string; userId: string }> {
    const first = await http().get("/session");
    return { cookie: cookieValue(first.headers["set-cookie"], "__Host-agri_session") ?? "", userId: first.body.userId };
  }

  it("changes crop and area, keeps coordinates, and writes an audit row without field values", async () => {
    const me = await signedIn();
    const field = await app.get(FIELDS_REPOSITORY).create(me.userId, WHEAT);
    const res = await http().patch(`/fields/${field.id}`).set("Cookie", me.cookie).send({ crop: "barley", areaHa: "20.00" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: field.id, crop: "barley", areaHa: 20, lat: 45.76, lon: 4.84 });
    const audit = (await test.db.execute(sql`select actor, action, payload from audit_log where user_id = ${me.userId}`)) as unknown as {
      rows: Array<{ actor: string; action: string; payload: { changed: string[] } }>;
    };
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]).toMatchObject({ actor: "user", action: "field.update" });
    expect(audit.rows[0].payload.changed.sort()).toEqual(["areaHa", "crop"]);
    expect(JSON.stringify(audit.rows[0].payload)).not.toContain("barley");
  });

  it("does not let a user change another user's field", async () => {
    const alice = await signedIn();
    const field = await app.get(FIELDS_REPOSITORY).create(alice.userId, WHEAT);
    const bob = await signedIn();
    const res = await http().patch(`/fields/${field.id}`).set("Cookie", bob.cookie).send({ crop: "barley" });
    expect(res.status).toBe(404);
  });

  it("answers 409 when the new name is already used by another field of the user", async () => {
    const me = await signedIn();
    await app.get(FIELDS_REPOSITORY).create(me.userId, WHEAT);
    const second = await app.get(FIELDS_REPOSITORY).create(me.userId, { ...WHEAT, name: "Barley near Berlin" });
    const res = await http().patch(`/fields/${second.id}`).set("Cookie", me.cookie).send({ name: "wheat near lyon" });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe("field_name_taken");
  });

  it("rejects coordinates and an invalid area", async () => {
    const me = await signedIn();
    const field = await app.get(FIELDS_REPOSITORY).create(me.userId, WHEAT);
    expect((await http().patch(`/fields/${field.id}`).set("Cookie", me.cookie).send({ lat: 10 })).status).toBe(400);
    expect((await http().patch(`/fields/${field.id}`).set("Cookie", me.cookie).send({ areaHa: "-3" })).status).toBe(400);
  });
});
