import { Annotation, END, interrupt, START, StateGraph, type BaseCheckpointSaver } from "@langchain/langgraph";
import type { AgentApprovalsPort } from "@/modules/agent/agent.types";
import { judge, type Attempt, type JudgeDecision, type WriteProposal } from "@/modules/agent/workflows/multi-agent/judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheck, SprayCheckOutcome, SprayCheckTrace } from "@/modules/agent/workflows/spray-check/schemas";

export type AttemptRun = { draft: SprayCheck | null; toolResults: ToolResult[]; trace: SprayCheckTrace; proposal?: WriteProposal | null };

export type AttemptRunner = (input: { question: string; notes: string[]; now: Date }) => Promise<AttemptRun>;

export const MAX_ATTEMPTS = 2;

export type ApprovalAnswer = "confirmed" | "rejected";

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
  now: Annotation<string>(),
  attemptsUsed: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),
  attempt: Annotation<Attempt>({ reducer: (_, next) => next, default: () => ({ draft: null, toolResults: [] }) }),
  notes: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
  decision: Annotation<JudgeDecision | null>({ reducer: (_, next) => next, default: () => null }),
  outcome: Annotation<SprayCheckOutcome | null>({ reducer: (_, next) => next, default: () => null }),
  trace: Annotation<SprayCheckTrace>({ reducer: addTrace, default: () => EMPTY_TRACE }),
  threadKey: Annotation<string>({ reducer: (_, next) => next, default: () => "" }),
  actionId: Annotation<string | null>({ reducer: (_, next) => next, default: () => null }),
  approval: Annotation<ApprovalAnswer | null>({ reducer: (_, next) => next, default: () => null }),
  trail: Annotation<string[]>({ reducer: (current, next) => [...current, ...next], default: () => [] }),
});

type SprayStateType = typeof SprayState.State;

function toOutcome(decision: JudgeDecision, trace: SprayCheckTrace): SprayCheckOutcome | null {
  if (decision.route === "accept") {
    return { ok: true, result: decision.result, overridden: decision.overridden, reasonSource: decision.reasonSource, trace };
  }
  if (decision.route === "retry") return null;
  if (decision.route === "ask_human") return { ok: true, result: decision.result, overridden: decision.overridden, reasonSource: decision.reasonSource, trace };
  if ("result" in decision) return { ok: true, result: decision.result, overridden: false, reasonSource: "rules", trace };
  return { ok: false, error: decision.error, trace };
}

export type BuildSprayGraphInput = {
  runAttempt: AttemptRunner;
  maxAttempts?: number;
  approvals?: AgentApprovalsPort;
  userId?: string;
  channel?: "web" | "telegram" | "mcp";
  approvalTtlMs?: number;
  checkpointer?: BaseCheckpointSaver;
};

export function buildSprayGraph({ runAttempt, maxAttempts = MAX_ATTEMPTS, approvals, userId = "", channel = "web", approvalTtlMs = 15 * 60_000, checkpointer }: BuildSprayGraphInput) {
  return new StateGraph(SprayState)
    .addNode("generate", async (state: SprayStateType) => {
      const run = await runAttempt({ question: state.question, notes: state.notes, now: new Date(state.now) });
      return {
        attemptsUsed: state.attemptsUsed + 1,
        attempt: { draft: run.draft, toolResults: run.toolResults, proposal: run.proposal ?? null },
        trace: run.trace,
        trail: ["generate"],
      };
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
    .addNode("propose", async (state: SprayStateType) => {
      if (!approvals) throw new Error("spray graph: approvals port is required for a write proposal");
      if (state.decision?.route !== "ask_human") throw new Error("spray graph: propose reached without a proposal");
      const { proposal } = state.decision;
      const action = await approvals.propose({
        userId,
        channel,
        type: proposal.type,
        payload: proposal.payload,
        expiresAt: new Date(new Date(state.now).getTime() + approvalTtlMs),
        runId: state.threadKey,
        idempotencyKey: `${state.threadKey}:${state.attemptsUsed}`,
      });
      return { actionId: action.id, trail: ["propose"] };
    })
    .addNode("await_approval", (state: SprayStateType) => {
      const answer = interrupt<{ actionId: string | null }, ApprovalAnswer>({ actionId: state.actionId });
      return { approval: answer, trail: ["await_approval"] };
    })
    .addEdge(START, "generate")
    .addEdge("generate", "judge")
    .addConditionalEdges("judge", (state: SprayStateType) => {
      if (state.decision?.route === "retry") return "generate";
      if (state.decision?.route === "ask_human") return "propose";
      return END;
    })
    .addEdge("propose", "await_approval")
    .addEdge("await_approval", END)
    .compile({ checkpointer });
}
