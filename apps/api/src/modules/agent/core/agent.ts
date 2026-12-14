import { isStepCount, Output, ToolLoopAgent, type InferAgentUIMessage, type LanguageModel, type UIMessage } from "ai";
import type { AgriChatData } from "@agri/shared/contracts";
import { z } from "zod";
import { buildInstructions, STRUCTURED_OUTPUT_INSTRUCTIONS } from "@/modules/agent/core/instructions";
import { chatModel, MAX_AGENT_STEPS, MAX_OUTPUT_TOKENS } from "@/modules/agent/core/model";
import { sprayCheckSchema } from "@/modules/agent/workflows/spray-check/schemas";
import type { AgentPorts } from "@/modules/agent/agent.types";
import { agentToolsContext, createAgentTools } from "@/modules/agent/tools";

export const agentCallOptionsSchema = z.object({
  now: z.date(),
  userId: z.string().uuid().optional(),
});

export type AgentCallOptions = z.infer<typeof agentCallOptionsSchema>;

export type AgentFactoryOptions = {
  ports: AgentPorts;
  model?: LanguageModel;
  maxRetries?: number;
  telemetryFunctionId?: string;
};

export function createAgriAgent({ ports, model = chatModel(), maxRetries, telemetryFunctionId = "chat" }: AgentFactoryOptions) {
  return new ToolLoopAgent({
    model,
    tools: createAgentTools(ports),
    toolsContext: agentToolsContext(),
    callOptionsSchema: agentCallOptionsSchema,
    prepareCall: ({ options, ...settings }) => ({
      ...settings,
      instructions: buildInstructions(options.now),
      toolsContext: agentToolsContext(options.now, options.userId),
    }),
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries,
    telemetry: { functionId: telemetryFunctionId },
  });
}

export function createSprayCheckAgent({
  ports,
  model = chatModel(),
  maxRetries,
  telemetryFunctionId = "spray-check",
}: AgentFactoryOptions) {
  return new ToolLoopAgent({
    model,
    tools: createAgentTools(ports),
    toolsContext: agentToolsContext(),
    callOptionsSchema: agentCallOptionsSchema,
    prepareCall: ({ options, ...settings }) => ({
      ...settings,
      instructions: `${buildInstructions(options.now)}\n\n${STRUCTURED_OUTPUT_INSTRUCTIONS}`,
      toolsContext: agentToolsContext(options.now),
    }),
    activeTools: ["getWeather", "sprayWindow"],
    output: Output.object({ schema: sprayCheckSchema }),
    stopWhen: isStepCount(MAX_AGENT_STEPS),
    maxOutputTokens: MAX_OUTPUT_TOKENS,
    maxRetries,
    telemetry: { functionId: telemetryFunctionId },
  });
}

export type AgriAgent = ReturnType<typeof createAgriAgent>;
type AgentUITools = InferAgentUIMessage<AgriAgent> extends UIMessage<unknown, never, infer TOOLS> ? TOOLS : never;

export type AgriAgentUIMessage = UIMessage<unknown, AgriChatData, AgentUITools>;
