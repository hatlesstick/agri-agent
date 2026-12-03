import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { testApp } from "@tests/support/create-test-app";

describe("the Inngest endpoint", () => {
  let app: NestExpressApplication;

  const previous = process.env.INNGEST_DEV;

  beforeEach(async () => {
    process.env.INNGEST_DEV = "1";
    app = await testApp();
  });

  afterEach(async () => {
    await app.close();
    if (previous === undefined) delete process.env.INNGEST_DEV;
    else process.env.INNGEST_DEV = previous;
  });

  it("is mounted at /inngest and registers all three functions (public as /api/inngest through the web rewrite)", async () => {
    const response = await request(app.getHttpServer()).get("/inngest");
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ mode: "dev", function_count: 3 });
  });
});
