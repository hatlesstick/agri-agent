import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheck } from "@/modules/agent/workflows/spray-check/schemas";

export type TesterFailure =
  | { kind: "spray_window_not_called" }
  | { kind: "model_disagreed_with_tool" }
  | { kind: "dose_not_in_tools"; value: string }
  | { kind: "time_not_in_tools"; value: string }
  | { kind: "number_not_in_tools"; value: string };

export type TesterReport = { pass: boolean; failures: TesterFailure[] };

export type CheckDraftInput = {
  draft: SprayCheck;
  toolResults: ToolResult[];
  overridden: boolean;
};

const DOSE = /(?<!\d)\d+(?:[.,]\d+)?\s?(?:l\/ha|kg\/ha|ml\/ha|g\/ha|%)/gi;
const TIME = /(?<!\d)\d{1,2}:\d{2}(?!\d)/g;
const DATE = /(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g;
const NUMBER = /(?<!\d)\d+(?:[.,]\d+)?(?!\d)/g;

function matches(text: string, pattern: RegExp): string[] {
  return [...text.matchAll(pattern)].map((match) => match[0]);
}

function numericLeaves(value: unknown, into: Set<string>): Set<string> {
  if (typeof value === "number") into.add(String(value));
  else if (Array.isArray(value)) value.forEach((item) => numericLeaves(item, into));
  else if (typeof value === "object" && value !== null) Object.values(value).forEach((item) => numericLeaves(item, into));
  return into;
}

export function checkText(reason: string, toolResults: ToolResult[]): TesterFailure[] {
  const haystack = JSON.stringify(toolResults.map((result) => result.output));
  const leaves = numericLeaves(toolResults.map((result) => result.output), new Set<string>());
  const failures: TesterFailure[] = [];

  for (const value of matches(reason, DOSE)) {
    if (!haystack.includes(value)) failures.push({ kind: "dose_not_in_tools", value });
  }
  for (const value of matches(reason, TIME)) {
    if (!haystack.includes(value)) failures.push({ kind: "time_not_in_tools", value });
  }
  for (const value of matches(reason, DATE)) {
    if (!haystack.includes(value)) failures.push({ kind: "time_not_in_tools", value });
  }

  const rest = reason.replace(DOSE, " ").replace(TIME, " ").replace(DATE, " ");
  for (const value of matches(rest, NUMBER)) {
    if (!leaves.has(value.replace(",", "."))) failures.push({ kind: "number_not_in_tools", value });
  }
  return failures;
}

export function checkDraft({ draft, toolResults, overridden }: CheckDraftInput): TesterReport {
  if (!toolResults.some((result) => result.toolName === "sprayWindow")) {
    return { pass: false, failures: [{ kind: "spray_window_not_called" }] };
  }

  const failures: TesterFailure[] = [];
  if (overridden) failures.push({ kind: "model_disagreed_with_tool" });
  failures.push(...checkText(draft.reason, toolResults));
  return { pass: failures.length === 0, failures };
}
