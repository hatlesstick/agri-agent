import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApiEnv } from "@/config/api-env";
import { SprayCheckService } from "@/modules/spray-check/SprayCheckService";
import type { SprayCheckOutcome } from "@/modules/agent/workflows/spray-check/schemas";

const outcome: SprayCheckOutcome = {
  ok: false,
  error: "invalid_model_output",
  trace: { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] },
};

const { buildSprayGraph, runSprayCheck } = vi.hoisted(() => ({
  buildSprayGraph: vi.fn(),
  runSprayCheck: vi.fn(async () => outcome),
}));

vi.mock("@/modules/agent/workflows/multi-agent/spray-graph", () => ({ buildSprayGraph }));
vi.mock("@/modules/agent/workflows/spray-check/run", () => ({ runSprayCheck }));

function serviceWith(multiAgentSpray: boolean) {
  const env = { MULTI_AGENT_SPRAY: multiAgentSpray } as ApiEnv;
  return new SprayCheckService({} as never, () => new Date("2026-12-14T06:00:00Z"), env, {} as never);
}

describe("SprayCheckService with MULTI_AGENT_SPRAY", () => {
  beforeEach(() => {
    buildSprayGraph.mockReset();
    runSprayCheck.mockClear();
    buildSprayGraph.mockReturnValue({ invoke: vi.fn(async () => ({ outcome })) });
  });

  it("answers through the spray graph when the flag is on", async () => {
    const result = await serviceWith(true).check({ question: "Can I spray in Lyon tomorrow?" });

    expect(buildSprayGraph).toHaveBeenCalledTimes(1);
    expect(result).toEqual(outcome);
  });

  it("calls the spray agent directly when the flag is off", async () => {
    await serviceWith(false).check({ question: "Can I spray in Lyon tomorrow?" });

    expect(buildSprayGraph).not.toHaveBeenCalled();
    expect(runSprayCheck).toHaveBeenCalledTimes(1);
  });
});
