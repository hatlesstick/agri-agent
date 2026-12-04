import { describe, expect, it } from "vitest";
import { hashLinkCode, newLinkCode } from "@/modules/identity/link/link-code";

describe("link codes", () => {
  it("creates eight characters from a readable alphabet without look-alikes", () => {
    const code = newLinkCode();
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
  });

  it("hashes the same code the same way regardless of case and surrounding spaces", () => {
    expect(hashLinkCode(" abc23defg ")).toBe(hashLinkCode("ABC23DEFG"));
    expect(hashLinkCode("ABC23DEFG")).not.toBe(hashLinkCode("ABC23DEFH"));
  });
});
