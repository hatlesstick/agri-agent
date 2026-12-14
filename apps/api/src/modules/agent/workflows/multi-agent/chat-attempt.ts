import type { LanguageModel, ModelMessage } from "ai";
import { createAgriAgent } from "@/modules/agent/core/agent";
import { AGENT_TIMEOUT_MS } from "@/modules/agent/core/model";
import type { AgentPorts } from "@/modules/agent/agent.types";
import type { ChatAttemptRunner } from "@/modules/agent/workflows/multi-agent/chat-graph";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheckTrace } from "@/modules/agent/workflows/spray-check/schemas";

export type ChatAttemptRunnerOptions = {
  ports: AgentPorts;
  userId: string;
  model?: LanguageModel;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
};

function withNotes(history: ModelMessage[], notes: string[]): ModelMessage[] {
  if (notes.length === 0) return history;
  const text = `Checker notes for your next answer:\n${notes.map((note) => `- ${note}`).join("\n")}`;
  return [...history, { role: "user", content: text }];
}

export function createChatAttemptRunner({ ports, userId, model, abortSignal, timeoutMs = AGENT_TIMEOUT_MS }: ChatAttemptRunnerOptions): ChatAttemptRunner {
  return async ({ history, notes, now }) => {
    const trace: SprayCheckTrace = { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] };
    const toolResults: ToolResult[] = [];
    const agent = createAgriAgent({ ports, model });
    const result = await agent.generate({
      messages: withNotes(history, notes),
      options: { now, userId },
      abortSignal,
      timeout: timeoutMs,
      onStepEnd: (step) => {
        trace.steps += 1;
        trace.inputTokens += step.usage.inputTokens ?? 0;
        trace.outputTokens += step.usage.outputTokens ?? 0;
        trace.toolCalls.push(...step.toolCalls.map(({ toolName, input }) => ({ toolName, input })));
        toolResults.push(...step.toolResults.map(({ toolName, output }) => ({ toolName, output })));
      },
    });
    return { text: result.text, toolResults, trace };
  };
}
