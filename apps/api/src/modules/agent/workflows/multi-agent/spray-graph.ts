import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { SprayCheckOutcome } from "@/modules/agent/workflows/spray-check/schemas";

export type SprayAgentRunner = (input: { question: string; now: Date }) => Promise<SprayCheckOutcome>;

const SprayState = Annotation.Root({
  question: Annotation<string>(),
  now: Annotation<Date>(),
  outcome: Annotation<SprayCheckOutcome | null>({ reducer: (_, next) => next, default: () => null }),
  trail: Annotation<string[]>({ reducer: (current, next) => [...current, ...next], default: () => [] }),
});

export function buildSprayGraph({ runAgent }: { runAgent: SprayAgentRunner }) {
  return new StateGraph(SprayState)
    .addNode("agent", async (state) => ({
      outcome: await runAgent({ question: state.question, now: state.now }),
      trail: ["agent"],
    }))
    .addEdge(START, "agent")
    .addEdge("agent", END)
    .compile();
}
