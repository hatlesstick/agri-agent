import { describe, expect, it, vi } from "vitest";
import { buildSprayGraph } from "@/modules/agent/workflows/multi-agent/spray-graph";
import type { SprayCheckOutcome } from "@/modules/agent/workflows/spray-check/schemas";

const outcome: SprayCheckOutcome = {
  ok: false,
  error: "invalid_model_output",
  trace: { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] },
};

describe("spray graph skeleton", () => {
  it("passes the question and clock to the agent runner and returns its outcome unchanged", async () => {
    const runAgent = vi.fn(async () => outcome);
    const now = new Date("2026-12-14T06:00:00Z");
    const graph = buildSprayGraph({ runAgent });

    const result = await graph.invoke({ question: "Can I spray in Lyon tomorrow?", now });

    expect(runAgent).toHaveBeenCalledWith({ question: "Can I spray in Lyon tomorrow?", now });
    expect(result.outcome).toEqual(outcome);
    expect(result.trail).toEqual(["agent"]);
  });
});
