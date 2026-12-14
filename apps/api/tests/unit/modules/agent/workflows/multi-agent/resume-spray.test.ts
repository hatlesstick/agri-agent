import { MemorySaver } from "@langchain/langgraph";
import { describe, expect, it, vi } from "vitest";
import { resumeSprayAction } from "@/modules/agent/workflows/multi-agent/resume-spray";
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
    rejectedReasons: {},
  },
};

const draft: SprayCheck = {
  city: "Lyon",
  canSpray: true,
  bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" },
  reason: "Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time).",
};

const runWithProposal: AttemptRun & { proposal: { type: string; payload: Record<string, unknown> } } = {
  draft,
  toolResults: [sprayWindowOk],
  trace: { steps: 1, inputTokens: 1, outputTokens: 1, toolCalls: [] },
  proposal: { type: "field.save", payload: { name: "Wheat 12" } },
};

function pausedThread(threadId: string) {
  const checkpointer = new MemorySaver();
  const propose = vi.fn(async () => ({ id: "action-resume" }) as never);
  const graph = buildSprayGraph({ runAttempt: vi.fn(async () => runWithProposal), approvals: { propose }, userId: "user-1", checkpointer });
  const config = { configurable: { thread_id: threadId } };
  return { checkpointer, graph, config, propose, input: { question: "Save Wheat 12?", now: "2026-12-14T06:00:00.000Z", threadKey: threadId } };
}

describe("resumeSprayAction", () => {
  it("resumes a thread paused for approval with the human answer", async () => {
    const { checkpointer, graph, config, input } = pausedThread("thread-resume");
    await graph.invoke(input, config);

    expect(await resumeSprayAction({ checkpointer, threadId: "thread-resume", answer: "rejected" })).toEqual({ resumed: true });
    expect((await graph.getState(config)).values.approval).toBe("rejected");
  });

  it("does nothing on a second resume of the same thread", async () => {
    const { checkpointer, graph, config, input, propose } = pausedThread("thread-twice");
    await graph.invoke(input, config);
    await resumeSprayAction({ checkpointer, threadId: "thread-twice", answer: "confirmed" });

    expect(await resumeSprayAction({ checkpointer, threadId: "thread-twice", answer: "rejected" })).toEqual({ resumed: false });
    expect((await graph.getState(config)).values.approval).toBe("confirmed");
    expect(propose).toHaveBeenCalledTimes(1);
  });

  it("does nothing for a thread that never paused", async () => {
    expect(await resumeSprayAction({ checkpointer: new MemorySaver(), threadId: "unknown-thread", answer: "confirmed" })).toEqual({ resumed: false });
  });
});

