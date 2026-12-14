import { Command, MemorySaver } from "@langchain/langgraph";
import { describe, expect, it, vi } from "vitest";
import { buildSprayGraph, type AttemptRun } from "@/modules/agent/workflows/multi-agent/spray-graph";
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

const draft: SprayCheck = {
  city: "Lyon",
  canSpray: true,
  bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" },
  reason: "Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time).",
};

const proposal = { type: "field.save", payload: { name: "Wheat 12" } };

function runWithProposal(): AttemptRun & { proposal: typeof proposal } {
  return { draft, toolResults: [sprayWindowOk], trace: { steps: 1, inputTokens: 1, outputTokens: 1, toolCalls: [] }, proposal };
}

function setup() {
  const propose = vi.fn(async () => ({ id: "action-1", userId: "user-1", type: proposal.type, payload: proposal.payload, status: "awaiting_confirmation", expiresAt: new Date() }));
  const runAttempt = vi.fn(async () => runWithProposal());
  const graph = buildSprayGraph({ runAttempt, approvals: { propose }, userId: "user-1", channel: "web", approvalTtlMs: 15 * 60_000, checkpointer: new MemorySaver() });
  const config = { configurable: { thread_id: "thread-approval" } };
  return { graph, propose, config };
}

const input = { question: "Save Wheat 12 and spray it tomorrow?", now: "2026-12-14T06:00:00.000Z", threadKey: "thread-approval" };

describe("spray graph approval", () => {
  it("proposes the write once and pauses before anything is executed", async () => {
    const { graph, propose, config } = setup();

    await graph.invoke(input, config);

    expect(propose).toHaveBeenCalledTimes(1);
    expect(propose).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        channel: "web",
        type: "field.save",
        payload: proposal.payload,
        runId: "thread-approval",
        expiresAt: new Date("2026-12-14T06:15:00.000Z"),
      }),
    );
    expect((await graph.getState(config)).next).toEqual(["await_approval"]);
  });

  it("resumes once with the human decision and does not propose again on a second resume", async () => {
    const { graph, propose, config } = setup();
    await graph.invoke(input, config);

    const resumed = await graph.invoke(new Command({ resume: "confirmed" }), config);
    expect(resumed.approval).toBe("confirmed");
    expect(resumed.actionId).toBe("action-1");

    const second = await graph.invoke(new Command({ resume: "rejected" }), config);
    expect(second.approval).toBe("confirmed");
    expect(propose).toHaveBeenCalledTimes(1);
  });
});
