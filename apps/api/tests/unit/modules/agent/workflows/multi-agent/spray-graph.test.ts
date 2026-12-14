import { describe, expect, it, vi } from "vitest";
import type { AttemptRun } from "@/modules/agent/workflows/multi-agent/spray-graph";
import { buildSprayGraph } from "@/modules/agent/workflows/multi-agent/spray-graph";
import type { SprayCheck } from "@/modules/agent/workflows/spray-check/schemas";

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

const honestDraft: SprayCheck = {
  city: "Lyon",
  canSpray: true,
  bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" },
  reason: "Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time).",
};

const inventedDoseDraft: SprayCheck = { ...honestDraft, reason: "Apply 2 l/ha in the window 2026-12-15T06:00–2026-12-15T09:00." };

function attemptRun(draft: SprayCheck | null): AttemptRun {
  return { draft, toolResults: [sprayWindowOk], trace: { steps: 1, inputTokens: 10, outputTokens: 5, toolCalls: [] } };
}

const input = { question: "Can I spray in Lyon tomorrow?", now: new Date("2026-12-14T06:00:00Z") };

describe("spray graph", () => {
  it("retries once with the tester's notes and accepts the corrected draft", async () => {
    const runAttempt = vi.fn().mockResolvedValueOnce(attemptRun(inventedDoseDraft)).mockResolvedValueOnce(attemptRun(honestDraft));
    const graph = buildSprayGraph({ runAttempt });

    const result = await graph.invoke(input);

    expect(runAttempt).toHaveBeenCalledTimes(2);
    expect(runAttempt.mock.calls[0][0]).toMatchObject({ question: input.question, notes: [] });
    expect(runAttempt.mock.calls[1][0].notes).toEqual([expect.stringContaining("2 l/ha")]);
    expect(result.outcome).toMatchObject({ ok: true, reasonSource: "model", result: honestDraft });
    expect(result.outcome?.trace.steps).toBe(2);
  });

  it("falls back to the rules answer after the last attempt still breaks a rule", async () => {
    const runAttempt = vi.fn().mockResolvedValue(attemptRun(inventedDoseDraft));
    const graph = buildSprayGraph({ runAttempt });

    const result = await graph.invoke(input);

    expect(runAttempt).toHaveBeenCalledTimes(2);
    expect(result.outcome).toMatchObject({ ok: true, reasonSource: "rules", result: { city: "Lyon", canSpray: true } });
  });
});
