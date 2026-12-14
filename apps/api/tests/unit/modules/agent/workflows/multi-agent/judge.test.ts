import { describe, expect, it } from "vitest";
import { judge } from "@/modules/agent/workflows/multi-agent/judge";
import type { ToolResult } from "@/modules/agent/workflows/spray-check/reconcile";
import type { SprayCheck } from "@/modules/agent/workflows/spray-check/schemas";

const sprayWindowOk: ToolResult = {
  toolName: "sprayWindow",
  output: {
    city: "Lyon",
    date: "2026-12-15",
    timezone: "Europe/Paris",
    canSpray: true,
    bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00", hours: 3 },
    windows: [{ from: "2026-12-15T06:00", to: "2026-12-15T09:00", hours: 3 }],
    rejectedReasons: { wind_too_high: 2 },
  },
};

const honestDraft: SprayCheck = {
  city: "Lyon",
  canSpray: true,
  bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" },
  reason: "Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time).",
};

const inventedDoseDraft: SprayCheck = { ...honestDraft, reason: "Apply 2 l/ha in the window 2026-12-15T06:00–2026-12-15T09:00." };

describe("judge", () => {
  it("accepts a draft that passes the tester and matches the tool result", () => {
    const decision = judge({ attempt: { draft: honestDraft, toolResults: [sprayWindowOk] }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision).toEqual({ route: "accept", result: { ...honestDraft }, overridden: false, reasonSource: "model" });
  });

  it("asks a human when the answer passes and the attempt carries a write proposal", () => {
    const proposal = { type: "field.save", payload: { name: "Wheat 12" } };
    const decision = judge({ attempt: { draft: honestDraft, toolResults: [sprayWindowOk], proposal }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision).toMatchObject({ route: "ask_human", proposal, result: honestDraft });
  });

  it("retries with the tester's notes when the draft invents a dose and attempts are left", () => {
    const decision = judge({ attempt: { draft: inventedDoseDraft, toolResults: [sprayWindowOk] }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision.route).toBe("retry");
    expect(decision).toMatchObject({ notes: [expect.stringContaining("2 l/ha")] });
  });

  it("falls back to the rules answer once attempts are exhausted and the tools returned a window", () => {
    const decision = judge({ attempt: { draft: inventedDoseDraft, toolResults: [sprayWindowOk] }, attemptsUsed: 2, maxAttempts: 2 });

    expect(decision).toMatchObject({ route: "refuse", result: { city: "Lyon", canSpray: true, reason: expect.stringContaining("Suitable window") }, reasonSource: "rules" });
  });

  it("refuses with spray_window_not_called when the model never called sprayWindow and attempts are exhausted", () => {
    const decision = judge({ attempt: { draft: honestDraft, toolResults: [] }, attemptsUsed: 2, maxAttempts: 2 });

    expect(decision).toEqual({ route: "refuse", error: "spray_window_not_called" });
  });

  it("refuses at once with spray_window_not_called when the model skipped sprayWindow, without a retry", () => {
    const decision = judge({ attempt: { draft: honestDraft, toolResults: [] }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision).toEqual({ route: "refuse", error: "spray_window_not_called" });
  });

  it("retries when the model produced no output and attempts are left", () => {
    const decision = judge({ attempt: { draft: null, toolResults: [sprayWindowOk] }, attemptsUsed: 1, maxAttempts: 2 });

    expect(decision).toEqual({ route: "retry", notes: ["The previous attempt produced no valid answer. Answer using the sprayWindow result."] });
  });

  it("refuses with invalid_model_output when there is no output and no tool data", () => {
    const decision = judge({ attempt: { draft: null, toolResults: [] }, attemptsUsed: 2, maxAttempts: 2 });

    expect(decision).toEqual({ route: "refuse", error: "invalid_model_output" });
  });
});
