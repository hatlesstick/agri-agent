import { describe, expect, it } from "vitest";
import { hashOpaqueToken, newOpaqueToken } from "@/modules/mcp/oauth/mcp-oauth-tokens";

describe("opaque tokens", () => {
  it("generates distinct prefixed values", () => {
    const a = newOpaqueToken("agri_at");
    const b = newOpaqueToken("agri_at");
    expect(a).not.toBe(b);
    expect(a.startsWith("agri_at_")).toBe(true);
  });

  it("hashes to 64 hex characters that never equal the input", () => {
    const token = newOpaqueToken("agri_rt");
    const hash = hashOpaqueToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
  });
});
