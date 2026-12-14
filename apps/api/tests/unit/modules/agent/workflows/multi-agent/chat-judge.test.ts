import { describe, expect, it } from "vitest";
import { judgeText } from "@/modules/agent/workflows/multi-agent/chat-judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";

const searchDocs: ToolResult = { toolName: "searchDocs", output: [{ source: "drift.md", text: "Keep the boom low and avoid strong wind." }] };

describe("judgeText", () => {
  it("accepts an answer that passes the text checks", () => {
    expect(judgeText({ attempt: { text: "Keep the boom low and avoid strong wind.", toolResults: [searchDocs] }, attemptsUsed: 1, maxAttempts: 2 })).toEqual({
      route: "accept",
      text: "Keep the boom low and avoid strong wind.",
    });
  });

  it("retries with a note when the answer invents a dose and attempts are left", () => {
    const decision = judgeText({ attempt: { text: "Use 2 l/ha of the product.", toolResults: [searchDocs] }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision).toMatchObject({ route: "retry", notes: [expect.stringContaining("2 l/ha")] });
  });

  it("retries when there is no text and attempts are left", () => {
    expect(judgeText({ attempt: { text: "  ", toolResults: [] }, attemptsUsed: 1, maxAttempts: 2 })).toEqual({
      route: "retry",
      notes: ["The previous attempt produced no answer. Answer the question in the user's language."],
    });
  });

  it("refuses once attempts are exhausted and the answer still breaks a rule", () => {
    expect(judgeText({ attempt: { text: "Use 2 l/ha.", toolResults: [searchDocs] }, attemptsUsed: 2, maxAttempts: 2 })).toEqual({ route: "refuse" });
  });
});
