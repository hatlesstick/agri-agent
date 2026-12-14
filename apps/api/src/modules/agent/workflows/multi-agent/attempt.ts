import { Logger } from "@nestjs/common";
import { NoObjectGeneratedError, NoOutputGeneratedError, type LanguageModel } from "ai";
import { createSprayCheckAgent } from "@/modules/agent/core/agent";
import { AGENT_TIMEOUT_MS } from "@/modules/agent/core/model";
import type { AgentPorts } from "@/modules/agent/agent.types";
import type { AttemptRunner } from "@/modules/agent/workflows/multi-agent/spray-graph";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheckTrace } from "@/modules/agent/workflows/spray-check/schemas";

const logger = new Logger("SprayAttempt");

export type AttemptRunnerOptions = {
  ports: AgentPorts;
  model?: LanguageModel;
  maxRetries?: number;
  telemetryFunctionId?: string;
  abortSignal?: AbortSignal;
  timeoutMs?: number;
};

function withNotes(question: string, notes: string[]): string {
  if (notes.length === 0) return question;
  return `${question}\n\nChecker notes for your answer:\n${notes.map((note) => `- ${note}`).join("\n")}`;
}

export function createSprayAttemptRunner({
  ports,
  model,
  maxRetries,
  telemetryFunctionId = "spray-check",
  abortSignal,
  timeoutMs = AGENT_TIMEOUT_MS,
}: AttemptRunnerOptions): AttemptRunner {
  return async ({ question, notes, now }) => {
    const trace: SprayCheckTrace = { steps: 0, inputTokens: 0, outputTokens: 0, toolCalls: [] };
    const toolResults: ToolResult[] = [];
    const agent = createSprayCheckAgent({ ports, model, maxRetries, telemetryFunctionId });
    try {
      const result = await agent.generate({
        prompt: withNotes(question, notes),
        options: { now },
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
      return { draft: result.output, toolResults, trace };
    } catch (error) {
      if (NoObjectGeneratedError.isInstance(error) || NoOutputGeneratedError.isInstance(error)) {
        logger.warn("spray-check graph: attempt produced no valid object");
        return { draft: null, toolResults, trace };
      }
      throw error;
    }
  };
}
