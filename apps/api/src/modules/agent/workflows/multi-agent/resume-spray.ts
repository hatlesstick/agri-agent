import { Command } from "@langchain/langgraph";
import type { SprayCheckpointer } from "@/modules/agent/workflows/multi-agent/checkpointer";
import { buildSprayGraph, type ApprovalAnswer } from "@/modules/agent/workflows/multi-agent/spray-graph";

export type ResumeSprayInput = { checkpointer: SprayCheckpointer; threadId: string; answer: ApprovalAnswer };

async function noAttemptAfterDecision(): Promise<never> {
  throw new Error("spray resume: no attempt runs after a decision");
}

export async function resumeSprayAction({ checkpointer, threadId, answer }: ResumeSprayInput): Promise<{ resumed: boolean }> {
  const config = { configurable: { thread_id: threadId } };
  const graph = buildSprayGraph({ runAttempt: noAttemptAfterDecision, checkpointer });
  const snapshot = await graph.getState(config);
  if (!snapshot.next.includes("await_approval")) return { resumed: false };
  await graph.invoke(new Command({ resume: answer }), config);
  return { resumed: true };
}
