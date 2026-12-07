import { describe, expect, it } from "vitest";
import { formatArea } from "@/ui/helpers/format-area";

describe("formatArea", () => {
  it("always shows two decimals with the locale's decimal separator", () => {
    expect(formatArea(12.5, "en")).toBe("12.50");
    expect(formatArea(12.5, "uk")).toBe("12,50");
    expect(formatArea(42, "uk")).toBe("42,00");
  });

  it("groups thousands so large fields line up", () => {
    expect(formatArea(1250, "en")).toBe("1,250.00");
    expect(formatArea(1250.4, "uk")).toMatch(/^1\s250,40$/);
  });
});
