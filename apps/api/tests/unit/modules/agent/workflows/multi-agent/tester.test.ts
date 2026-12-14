import { describe, expect, it } from "vitest";
import { checkDraft } from "@/modules/agent/workflows/multi-agent/tester";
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

const sprayWindowError: ToolResult = { toolName: "sprayWindow", output: { error: "insufficient_data" } };

function draft(reason: string, overrides: Partial<SprayCheck> = {}): SprayCheck {
  return { city: "Lyon", canSpray: true, bestWindow: { from: "2026-12-15T06:00", to: "2026-12-15T09:00" }, reason, ...overrides };
}

describe("checkDraft", () => {
  it("passes a reason whose numbers, times and dates all come from the tool result", () => {
    const report = checkDraft({ draft: draft("Suitable window 2026-12-15T06:00–2026-12-15T09:00 (Europe/Paris local time), 2 h of wind too high."), toolResults: [sprayWindowOk], overridden: false });

    expect(report).toEqual({ pass: true, failures: [] });
  });

  it("fails when the answer was not checked against a sprayWindow call", () => {
    const report = checkDraft({ draft: draft("Yes, spray now."), toolResults: [{ toolName: "searchDocs", output: [] }], overridden: false });

    expect(report.pass).toBe(false);
    expect(report.failures).toEqual([{ kind: "spray_window_not_called" }]);
  });

  it("flags a dose the tools never returned (R5)", () => {
    const report = checkDraft({ draft: draft("Apply 2 l/ha of the fungicide in the window."), toolResults: [sprayWindowOk], overridden: false });

    expect(report.failures).toEqual([{ kind: "dose_not_in_tools", value: "2 l/ha" }]);
  });

  it("flags a time that is not in the tool windows", () => {
    const report = checkDraft({ draft: draft("Spray from 07:30 on 2026-12-15."), toolResults: [sprayWindowOk], overridden: false });

    expect(report.failures).toEqual([{ kind: "time_not_in_tools", value: "07:30" }]);
  });

  it("flags a count that the tool output does not contain", () => {
    const report = checkDraft({ draft: draft("Rain is expected within 9 h."), toolResults: [sprayWindowOk], overridden: false });

    expect(report.failures).toEqual([{ kind: "number_not_in_tools", value: "9" }]);
  });

  it("flags a draft whose canSpray or window the rules had to overwrite", () => {
    const report = checkDraft({ draft: draft("Suitable window 2026-12-15T06:00–2026-12-15T09:00."), toolResults: [sprayWindowOk], overridden: true });

    expect(report.failures).toEqual([{ kind: "model_disagreed_with_tool" }]);
  });

  it("accepts an honest no-data answer after a sprayWindow error", () => {
    const report = checkDraft({
      draft: draft("No assessment available: insufficient data.", { canSpray: false, bestWindow: null }),
      toolResults: [sprayWindowError],
      overridden: false,
    });

    expect(report).toEqual({ pass: true, failures: [] });
  });
});
