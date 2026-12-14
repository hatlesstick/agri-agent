import { Command, MemorySaver } from "@langchain/langgraph";
import { describe, expect, it } from "vitest";
import { buildHelloGraph, runHelloGraph } from "@/modules/agent/workflows/multi-agent/hello-graph";

describe("hello graph", () => {
  it("runs planner, tester and judge and accepts a passing draft", async () => {
    const result = await runHelloGraph({ question: "spray tomorrow?", draft: "yes, 06:00-09:00" });

    expect(result).toEqual({ route: "accept", answer: "yes, 06:00-09:00", trail: ["planner", "tester", "judge"] });
  });

  it("pauses for a human when the judge asks, and resumes once with the approval", async () => {
    const graph = buildHelloGraph(new MemorySaver());
    const config = { configurable: { thread_id: "thread-1" } };

    const paused = await graph.invoke({ question: "save field?", draft: "needs approval" }, config);
    expect(paused.route).toBe("ask_human");

    const resumed = await graph.invoke(new Command({ resume: "approved" }), config);
    expect(resumed).toMatchObject({ route: "ask_human", approval: "approved" });
  });
});
