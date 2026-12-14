import { randomUUID } from "node:crypto";
import { Command } from "@langchain/langgraph";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createSprayCheckpointer } from "@/modules/agent/workflows/multi-agent/checkpointer";
import { resumeSprayAction } from "@/modules/agent/workflows/multi-agent/resume-spray";
import { buildSprayGraph, type AttemptRun } from "@/modules/agent/workflows/multi-agent/spray-graph";
import type { SprayCheck } from "@/modules/agent/workflows/spray-check/schemas";
import { testDatabase } from "@tests/support/test-database";

const url = process.env.TEST_DATABASE_URL;

const sprayWindowOk = {
  toolName: "sprayWindow",
  output: {
    city: "Lyon",
    date: "2026-12-15",
    timezone: "Europe/Paris",
    canSpray: true,
    bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00", hours: 3 },
    windows: [{ from: "2026-12-15T06:00", to: "2026-12-15T09:00", hours: 3 }],
    rejectedReasons: { wind_too_high: 2 },
  },
};

const draft: SprayCheck = {
  city: "Lyon",
  canSpray: true,
  bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" },
  reason: "Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time).",
};

const run: AttemptRun & { proposal: { type: string; payload: Record<string, unknown> } } = {
  draft,
  toolResults: [sprayWindowOk],
  trace: { steps: 1, inputTokens: 1, outputTokens: 1, toolCalls: [] },
  proposal: { type: "field.save", payload: { name: "Wheat 12" } },
};

describe.skipIf(!url)("spray graph checkpoints in Postgres", () => {
  beforeAll(async () => {
    await (await testDatabase()).close();
  });

  it("resumes a paused graph on a new connection after a restart, and proposes once", async () => {
    const propose = vi.fn(async () => ({ id: "action-restart" }) as never);
    const runAttempt = vi.fn(async () => run);
    const config = { configurable: { thread_id: randomUUID() } };
    const input = { question: "Save Wheat 12 and spray it tomorrow?", now: "2026-12-14T06:00:00.000Z", threadKey: config.configurable.thread_id };

    const before = createSprayCheckpointer(url as string);
    await buildSprayGraph({ runAttempt, approvals: { propose }, userId: "user-1", checkpointer: before }).invoke(input, config);
    await before.end();

    const after = createSprayCheckpointer(url as string);
    const resumed = await buildSprayGraph({ runAttempt, approvals: { propose }, userId: "user-1", checkpointer: after }).invoke(new Command({ resume: "confirmed" }), config);
    await after.end();

    expect(resumed.approval).toBe("confirmed");
    expect(propose).toHaveBeenCalledTimes(1);
  });

  it("resumes a thread paused before a restart through the resume function, once", async () => {
    const propose = vi.fn(async () => ({ id: "action-resume-restart" }) as never);
    const runAttempt = vi.fn(async () => run);
    const threadId = randomUUID();
    const config = { configurable: { thread_id: threadId } };
    const input = { question: "Save Wheat 12 and spray it tomorrow?", now: "2026-12-14T06:00:00.000Z", threadKey: threadId };

    const before = createSprayCheckpointer(url as string);
    await buildSprayGraph({ runAttempt, approvals: { propose }, userId: "user-1", checkpointer: before }).invoke(input, config);
    await before.end();

    const after = createSprayCheckpointer(url as string);
    expect(await resumeSprayAction({ checkpointer: after, threadId, answer: "rejected" })).toEqual({ resumed: true });
    expect(await resumeSprayAction({ checkpointer: after, threadId, answer: "confirmed" })).toEqual({ resumed: false });
    expect((await buildSprayGraph({ runAttempt, approvals: { propose }, userId: "user-1", checkpointer: after }).getState(config)).values.approval).toBe("rejected");
    await after.end();
  });
});
