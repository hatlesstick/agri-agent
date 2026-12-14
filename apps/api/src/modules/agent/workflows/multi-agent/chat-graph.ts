import { Annotation, END, getWriter, START, StateGraph, type LangGraphRunnableConfig } from "@langchain/langgraph";
import type { ModelMessage } from "ai";
import { judgeText, type ChatAttempt, type ChatJudgeDecision } from "@/modules/agent/workflows/multi-agent/chat-judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheckTrace } from "@/modules/agent/workflows/spray-check/schemas";

export type ChatAttemptRun = { text: string | null; toolResults: ToolResult[]; trace: SprayCheckTrace };

export type ChatAttemptRunner = (input: { history: ModelMessage[]; notes: string[]; now: Date }) => Promise<ChatAttemptRun>;

export const CHAT_MAX_ATTEMPTS = 2;

const EMPTY_TRACE: SprayCheckTrace = { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] };

function addTrace(current: SprayCheckTrace, next: SprayCheckTrace): SprayCheckTrace {
  return {
    steps: current.steps + next.steps,
    inputTokens: current.inputTokens + next.inputTokens,
    outputTokens: current.outputTokens + next.outputTokens,
    toolCalls: [...current.toolCalls, ...next.toolCalls],
  };
}

const ChatState = Annotation.Root({
  history: Annotation<ModelMessage[]>(),
  now: Annotation<Date>(),
  attemptsUsed: Annotation<number>({ reducer: (_, next) => next, default: () => 0 }),
  attempt: Annotation<ChatAttempt>({ reducer: (_, next) => next, default: () => ({ text: null, toolResults: [] }) }),
  notes: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
  decision: Annotation<ChatJudgeDecision | null>({ reducer: (_, next) => next, default: () => null }),
  answer: Annotation<string | null>({ reducer: (_, next) => next, default: () => null }),
  refused: Annotation<boolean>({ reducer: (_, next) => next, default: () => false }),
  trace: Annotation<SprayCheckTrace>({ reducer: addTrace, default: () => EMPTY_TRACE }),
});

type ChatStateType = typeof ChatState.State;

export function buildChatGraph({ runAttempt, maxAttempts = CHAT_MAX_ATTEMPTS }: { runAttempt: ChatAttemptRunner; maxAttempts?: number }) {
  return new StateGraph(ChatState)
    .addNode("generate", async (state: ChatStateType, config: LangGraphRunnableConfig) => {
      getWriter(config)?.({ stage: "answering" });
      const run = await runAttempt({ history: state.history, notes: state.notes, now: state.now });
      return {
        attemptsUsed: state.attemptsUsed + 1,
        attempt: { text: run.text, toolResults: run.toolResults },
        trace: run.trace,
      };
    })
    .addNode("judge", (state: ChatStateType, config: LangGraphRunnableConfig) => {
      getWriter(config)?.({ stage: "checking" });
      const decision = judgeText({ attempt: state.attempt, attemptsUsed: state.attemptsUsed, maxAttempts });
      return {
        decision,
        notes: decision.route === "retry" ? decision.notes : [],
        answer: decision.route === "accept" ? decision.text : null,
        refused: decision.route === "refuse",
      };
    })
    .addEdge(START, "generate")
    .addEdge("generate", "judge")
    .addConditionalEdges("judge", (state: ChatStateType) => (state.decision?.route === "retry" ? "generate" : END))
    .compile();
}
