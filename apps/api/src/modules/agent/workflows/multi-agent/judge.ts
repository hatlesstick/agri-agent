import { checkDraft, type TesterFailure } from "@/modules/agent/workflows/multi-agent/tester";
import { reconcileSprayCheck, ruleBasedAnswer, type ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { ReasonSource, SprayCheck, SprayCheckError } from "@/modules/agent/workflows/spray-check/schemas";

export type WriteProposal = { type: string; payload: Record<string, unknown> };

export type Attempt = { draft: SprayCheck | null; toolResults: ToolResult[]; proposal?: WriteProposal | null };

export type JudgeInput = { attempt: Attempt; attemptsUsed: number; maxAttempts: number };

export type JudgeDecision =
  | { route: "accept"; result: SprayCheck; overridden: boolean; reasonSource: ReasonSource }
  | { route: "ask_human"; proposal: WriteProposal; result: SprayCheck; overridden: boolean; reasonSource: ReasonSource }
  | { route: "retry"; notes: string[] }
  | { route: "refuse"; result: SprayCheck; reasonSource: "rules" }
  | { route: "refuse"; error: SprayCheckError };

const NO_OUTPUT_NOTE = "The previous attempt produced no valid answer. Answer using the sprayWindow result.";

export function noteFor(failure: TesterFailure): string {
  switch (failure.kind) {
    case "spray_window_not_called":
      return "Call sprayWindow before answering.";
    case "model_disagreed_with_tool":
      return "Use exactly the canSpray and bestWindow returned by sprayWindow.";
    case "dose_not_in_tools":
      return `Remove the dose "${failure.value}": doses are not in the tool results.`;
    case "time_not_in_tools":
      return `Use only times from the sprayWindow result; "${failure.value}" is not in it.`;
    case "number_not_in_tools":
      return `Use only numbers from the sprayWindow result; "${failure.value}" is not in it.`;
  }
}

function exhausted(attempt: Attempt): JudgeDecision {
  if (!attempt.toolResults.some((result) => result.toolName === "sprayWindow")) {
    return { route: "refuse", error: attempt.draft === null ? "invalid_model_output" : "spray_window_not_called" };
  }
  const fallback = ruleBasedAnswer(attempt.toolResults);
  if (fallback) return { route: "refuse", result: fallback, reasonSource: "rules" };
  return { route: "refuse", error: "invalid_model_output" };
}

export function judge({ attempt, attemptsUsed, maxAttempts }: JudgeInput): JudgeDecision {
  const canRetry = attemptsUsed < maxAttempts;

  if (attempt.draft === null) {
    return canRetry ? { route: "retry", notes: [NO_OUTPUT_NOTE] } : exhausted(attempt);
  }

  if (!attempt.toolResults.some((result) => result.toolName === "sprayWindow")) return { route: "refuse", error: "spray_window_not_called" };

  const reconciliation = reconcileSprayCheck(attempt.draft, attempt.toolResults);
  const overridden = reconciliation.ok ? reconciliation.overridden : false;
  const report = checkDraft({ draft: attempt.draft, toolResults: attempt.toolResults, overridden });

  if (report.pass && reconciliation.ok) {
    const { result, reasonSource } = reconciliation;
    if (attempt.proposal) return { route: "ask_human", proposal: attempt.proposal, result, overridden, reasonSource };
    return { route: "accept", result, overridden, reasonSource };
  }
  if (canRetry) return { route: "retry", notes: report.failures.map(noteFor) };
  return exhausted(attempt);
}
