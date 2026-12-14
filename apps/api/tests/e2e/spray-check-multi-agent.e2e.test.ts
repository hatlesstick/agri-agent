import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemorySaver } from "@langchain/langgraph";
import { CLOCK } from "@/common/clock";
import { SPRAY_CHECKPOINTER } from "@/modules/agent";
import { testApp } from "@tests/support/create-test-app";
import { FIXTURE_NOW, stubOpenMeteo } from "@tests/support/open-meteo-stub";

const question = { question: "Can I spray in Lyon tomorrow?" };

async function ask(env: Record<string, string>) {
  const app: NestExpressApplication = await testApp([{ token: CLOCK, useValue: () => FIXTURE_NOW }, { token: SPRAY_CHECKPOINTER, useValue: new MemorySaver() }], env);
  try {
    return await request(app.getHttpServer()).post("/spray-check").send(question);
  } finally {
    await app.close();
  }
}

describe("POST /spray-check with MULTI_AGENT_SPRAY", () => {
  beforeEach(() => {
    stubOpenMeteo();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns the same answer through the graph as without it", async () => {
    const off = await ask({ MULTI_AGENT_SPRAY: "0" });
    const on = await ask({ MULTI_AGENT_SPRAY: "1" });

    expect(off.status).toBe(200);
    expect(on.status).toBe(200);
    expect(on.body).toEqual(off.body);
  });
});
