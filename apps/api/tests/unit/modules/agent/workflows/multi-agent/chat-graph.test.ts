import { describe, expect, it, vi } from "vitest";
import { buildChatGraph, type ChatAttemptRun } from "@/modules/agent/workflows/multi-agent/chat-graph";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";

const searchDocs: ToolResult = { toolName: "searchDocs", output: [{ source: "drift.md", text: "Keep the boom low and avoid strong wind." }] };
const trace = { steps: 1, inputTokens: 3, outputTokens: 2, toolCalls: [] };

function run(text: string | null): ChatAttemptRun {
  return { text, toolResults: [searchDocs], trace };
}

const history = [{ role: "user" as const, content: "What causes spray drift?" }];
const input = { history, now: new Date("2026-12-14T06:00:00Z") };

describe("chat graph", () => {
  it("retries once with the note and returns the corrected answer", async () => {
    const runAttempt = vi
      .fn()
      .mockResolvedValueOnce(run("Use 2 l/ha of the product."))
      .mockResolvedValueOnce(run("Keep the boom low and avoid strong wind."));
    const graph = buildChatGraph({ runAttempt });

    const result = await graph.invoke(input);

    expect(runAttempt).toHaveBeenCalledTimes(2);
    expect(runAttempt.mock.calls[1][0].notes).toEqual([expect.stringContaining("2 l/ha")]);
    expect(result).toMatchObject({ answer: "Keep the boom low and avoid strong wind.", refused: false });
    expect(result.trace.steps).toBe(2);
  });

  it("refuses without an answer when every attempt breaks a rule", async () => {
    const runAttempt = vi.fn().mockResolvedValue(run("Use 2 l/ha."));
    const graph = buildChatGraph({ runAttempt });

    const result = await graph.invoke(input);

    expect(runAttempt).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ answer: null, refused: true });
  });
});

describe("chat graph stage events", () => {
  it("emits the stage of every step through the custom stream, then the final state", async () => {
    const runAttempt = vi
      .fn()
      .mockResolvedValueOnce(run("Use 2 l/ha of the product."))
      .mockResolvedValueOnce(run("Keep the boom low and avoid strong wind."));
    const graph = buildChatGraph({ runAttempt });

    const stages: unknown[] = [];
    let final: { answer: string | null } | null = null;
    for await (const [mode, chunk] of await graph.stream(input, { streamMode: ["custom", "values"] })) {
      if (mode === "custom") stages.push(chunk);
      else final = chunk as { answer: string | null };
    }

    expect(stages).toEqual([{ stage: "answering" }, { stage: "checking" }, { stage: "answering" }, { stage: "checking" }]);
    expect(final?.answer).toBe("Keep the boom low and avoid strong wind.");
  });
});
