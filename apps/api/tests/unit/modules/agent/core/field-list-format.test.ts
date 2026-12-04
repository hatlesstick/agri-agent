import { describe, expect, it } from "vitest";
import { buildInstructions } from "@/modules/agent/core/instructions";

describe("agent instructions for listing fields", () => {
  it("asks for a clean bullet list with name, crop and area, and forbids ids and raw output", () => {
    const text = buildInstructions(new Date("2026-12-04T12:00:00.000Z"));
    expect(text).toContain("short bullet with its name, crop and area in hectares");
    expect(text).toContain("Never show field ids, coordinates or raw tool output");
  });
});
