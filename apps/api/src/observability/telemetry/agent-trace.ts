import { randomUUID } from "node:crypto";
import { propagateAttributes, type PropagateAttributesParams } from "@langfuse/tracing";

export type AgentChannel = "web" | "telegram" | "mcp" | "inngest";

export type AgentTrace = { channel: AgentChannel; userId?: string; sessionId?: string };

export function agentTraceParams({ channel, userId, sessionId }: AgentTrace, runId: string): PropagateAttributesParams {
  return { userId, sessionId, tags: [channel], metadata: { run_id: runId, channel } };
}

export function withAgentTrace<T>(trace: AgentTrace, call: () => Promise<T>): Promise<T> {
  return propagateAttributes(agentTraceParams(trace, randomUUID()), call);
}
