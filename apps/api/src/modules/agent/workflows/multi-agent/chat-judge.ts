import { checkText } from "@/modules/agent/workflows/multi-agent/tester";
import { noteFor } from "@/modules/agent/workflows/multi-agent/judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";

export type ChatAttempt = { text: string | null; toolResults: ToolResult[] };

export type ChatJudgeInput = { attempt: ChatAttempt; attemptsUsed: number; maxAttempts: number };

export type ChatJudgeDecision =
  | { route: "accept"; text: string }
  | { route: "retry"; notes: string[] }
  | { route: "refuse" };

const NO_TEXT_NOTE = "The previous attempt produced no answer. Answer the question in the user's language.";

export function judgeText({ attempt, attemptsUsed, maxAttempts }: ChatJudgeInput): ChatJudgeDecision {
  const canRetry = attemptsUsed < maxAttempts;
  const text = attempt.text?.trim() ?? "";

  if (text.length === 0) return canRetry ? { route: "retry", notes: [NO_TEXT_NOTE] } : { route: "refuse" };

  const failures = checkText(text, attempt.toolResults);
  if (failures.length === 0) return { route: "accept", text };
  return canRetry ? { route: "retry", notes: failures.map(noteFor) } : { route: "refuse" };
}
