import { describe, expect, it } from "vitest";
import { editDistance, matchFieldName } from "@/modules/agent/tools/shared/name-match";

const FIELDS = [
  { id: "w", name: "Wheat near Lyon" },
  { id: "b", name: "Barley near Berlin" },
];

describe("editDistance", () => {
  it("counts single-character edits", () => {
    expect(editDistance("barlye", "barley")).toBe(2);
    expect(editDistance("lyon", "lyon")).toBe(0);
  });
});

describe("matchFieldName", () => {
  it("matches exactly regardless of case and spaces", () => {
    expect(matchFieldName(FIELDS, "  wheat NEAR lyon ")?.id).toBe("w");
  });

  it("tolerates a small typo in a longer name", () => {
    expect(matchFieldName(FIELDS, "Barlye near Berlin")?.id).toBe("b");
    expect(matchFieldName(FIELDS, "Wheat near Lyo")?.id).toBe("w");
  });

  it("returns null for a name that is not close to any field", () => {
    expect(matchFieldName(FIELDS, "Barcelona")).toBeNull();
  });

  it("returns null when two fields are equally close, so the agent asks instead of guessing", () => {
    const similar = [
      { id: "1", name: "Plot A" },
      { id: "2", name: "Plot B" },
    ];
    expect(matchFieldName(similar, "Plot C")).toBeNull();
  });
});
