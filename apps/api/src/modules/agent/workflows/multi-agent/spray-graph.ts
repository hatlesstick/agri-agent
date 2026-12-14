import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { judge, type Attempt, type JudgeDecision } from "@/modules/agent/workflows/multi-agent/judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheck, SprayCheckOutcome, SprayCheckTrace } from "@/modules/agent/workflows/spray-check/schemas";

export type AttemptRun = { draft: SprayCheck | null; toolResults: ToolResult[]; trace: SprayCheckTrace };

export type AttemptRunner = (input: { question: string; notes: string[]; now: Date }) => Promise<AttemptRun>;

export const MAX_ATTEMPTS = 2;

const EMPTY_TRACE: SprayCheckTrace = { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] };

function addTrace(current: SprayCheckTrace, next: SprayCheckTrace): SprayCheckTrace {
  return {
    steps: current.steps + next.steps,
    inputTokens: current.inputTokens + next.inputTokens,
    outputTokens: current.outputTokens + next.outputTokens,
    toolCalls: [...current.toolCalls, ...next.toolCalls],
  };
}

const SprayState = Annotation.Root({
  question: Annotation<string>(),
  now: Annotation<Date>(),
  attemptsUsed: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),
  attempt: Annotation<Attempt>({ reducer: (_, next) => next, default: () => ({ draft: null, toolResults: [] }) }),
  notes: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
  decision: Annotation<JudgeDecision | null>({ reducer: (_, next) => next, default: () => null }),
  outcome: Annotation<SprayCheckOutcome | null>({ reducer: (_, next) => next, default: () => null }),
  trace: Annotation<SprayCheckTrace>({ reducer: addTrace, default: () => EMPTY_TRACE }),
  trail: Annotation<string[]>({ reducer: (current, next) => [...current, ...next], default: () => [] }),
});

type SprayStateType = typeof SprayState.State;

function toOutcome(decision: JudgeDecision, trace: SprayCheckTrace): SprayCheckOutcome | null {
  if (decision.route === "accept") {
    return { ok: true, result: decision.result, overridden: decision.overridden, reasonSource: decision.reasonSource, trace };
  }
  if (decision.route === "retry") return null;
  if ("result" in decision) return { ok: true, result: decision.result, overridden: false, reasonSource: "rules", trace };
  return { ok: false, error: decision.error, trace };
}

export function buildSprayGraph({ runAttempt, maxAttempts = MAX_ATTEMPTS }: { runAttempt: AttemptRunner; maxAttempts?: number }) {
  return new StateGraph(SprayState)
    .addNode("generate", async (state: SprayStateType) => {
      const run = await runAttempt({ question: state.question, notes: state.notes, now: state.now });
      return { attemptsUsed: state.attemptsUsed + 1, attempt: { draft: run.draft, toolResults: run.toolResults }, trace: run.trace, trail: ["generate"] };
    })
    .addNode("judge", (state: SprayStateType) => {
      const decision = judge({ attempt: state.attempt, attemptsUsed: state.attemptsUsed, maxAttempts });
      return {
        decision,
        notes: decision.route === "retry" ? decision.notes : [],
        outcome: toOutcome(decision, state.trace),
        trail: ["judge"],
      };
    })
    .addEdge(START, "generate")
    .addEdge("generate", "judge")
    .addConditionalEdges("judge", (state: SprayStateType) => (state.decision?.route === "retry" ? "generate" : END))
    .compile();
}
