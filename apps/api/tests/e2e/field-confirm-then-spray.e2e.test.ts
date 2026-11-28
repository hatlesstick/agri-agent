import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DATABASE } from "@/database";
import { PendingActionsService } from "@/modules/approvals/PendingActionsService";
import { FIELDS_REPOSITORY } from "@/modules/fields";
import { forecastForSource } from "@/modules/agent/tools/shared/forecast-source";
import type { WeatherPort } from "@/modules/weather";
import { cookieValue } from "@tests/support/oauth-stub";
import { testApp } from "@tests/support/create-test-app";
import { databaseHandle, testDatabase, type TestDatabase } from "@tests/support/test-database";

const NOW = new Date();
const IN_AN_HOUR = new Date(NOW.getTime() + 60 * 60 * 1000);
const WHEAT = { name: "Wheat near Lyon", crop: "wheat", lat: 45.76, lon: 4.84, areaHa: "12.50" };

describe("a saved field is usable for spraying by id, after confirmation", () => {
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
  const proposals = () => app.get(PendingActionsService);

  async function session(): Promise<{ cookie: string; userId: string }> {
    const first = await http().get("/session");
    return { cookie: cookieValue(first.headers["set-cookie"], "__Host-agri_session") ?? "", userId: first.body.userId };
  }

  function weatherSpy() {
    const getForecastAt = vi.fn(async (place: { name: string; latitude: number; longitude: number }) => place);
    return { port: { getForecastAt } as unknown as WeatherPort, getForecastAt };
  }

  it("after confirm, the agent's spray lookup by the new field id uses that field's coordinates", async () => {
    const me = await session();
    const action = await proposals().propose({ userId: me.userId, channel: "web", type: "field.save", payload: WHEAT, expiresAt: IN_AN_HOUR, idempotencyKey: "flow-1" });
    expect((await http().post(`/approvals/${action.id}/confirm`).set("Cookie", me.cookie)).status).toBe(200);

    const listed = await http().get("/fields").set("Cookie", me.cookie);
    const fieldId: string = listed.body.fields[0].id;
    const weather = weatherSpy();
    const result = await forecastForSource({ fieldId }, { weather: weather.port, fields: app.get(FIELDS_REPOSITORY), userId: me.userId });

    expect(weather.getForecastAt).toHaveBeenCalledWith({ name: "Wheat near Lyon", latitude: 45.76, longitude: 4.84 });
    expect(result).toMatchObject({ name: "Wheat near Lyon", latitude: 45.76, longitude: 4.84 });
  });

  it("after reject, nothing is saved and the field id the user never got does not resolve", async () => {
    const me = await session();
    const action = await proposals().propose({ userId: me.userId, channel: "web", type: "field.save", payload: WHEAT, expiresAt: IN_AN_HOUR, idempotencyKey: "flow-2" });
    expect((await http().post(`/approvals/${action.id}/reject`).set("Cookie", me.cookie)).status).toBe(200);

    expect((await http().get("/fields").set("Cookie", me.cookie)).body.fields).toEqual([]);
    const weather = weatherSpy();
    const result = await forecastForSource({ fieldId: action.id }, { weather: weather.port, fields: app.get(FIELDS_REPOSITORY), userId: me.userId });
    expect(result).toEqual({ error: "field_not_found" });
    expect(weather.getForecastAt).not.toHaveBeenCalled();
  });
});
