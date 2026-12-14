import { randomUUID } from "node:crypto";
import type { BaseCheckpointSaver } from "@langchain/langgraph";
import { createSprayAttemptRunner, type AttemptRunnerOptions } from "@/modules/agent/workflows/multi-agent/attempt";
import { buildSprayGraph } from "@/modules/agent/workflows/multi-agent/spray-graph";
import type { SprayCheckOutcome } from "@/modules/agent/workflows/spray-check/schemas";

export type RunSprayGraphInput = {
  question: string;
  now: Date;
  checkpointer: BaseCheckpointSaver;
  attempt: AttemptRunnerOptions;
  threadKey?: string;
};

export async function runSprayCheckThroughGraph({ question, now, checkpointer, attempt, threadKey = randomUUID() }: RunSprayGraphInput): Promise<SprayCheckOutcome> {
  const graph = buildSprayGraph({ runAttempt: createSprayAttemptRunner(attempt), checkpointer });
  const state = await graph.invoke({ question, now: now.toISOString(), threadKey }, { configurable: { thread_id: threadKey } });
  if (state.outcome === null) throw new Error("spray graph finished without an outcome");
  return state.outcome;
}
