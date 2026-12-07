import { describe, expect, it } from "vitest";
import { fakeMcpOAuthRepository } from "@tests/support/fake-mcp-oauth";

const now = new Date("2026-12-07T10:00:00Z");
const later = new Date("2026-12-07T10:10:00Z");
const code = {
  codeHash: "h1",
  clientId: "c1",
  userId: "u1",
  redirectUri: "https://claude.ai/api/mcp/auth_callback",
  codeChallenge: "challenge",
  scopes: [],
  resource: null,
  expiresAt: new Date("2026-12-07T10:05:00Z"),
};

describe("MCP OAuth codes", () => {
  it("consumes a code once", async () => {
    const repo = fakeMcpOAuthRepository();
    await repo.saveCode(code);
    expect(await repo.consumeCode("h1", now)).toMatchObject({ userId: "u1" });
    expect(await repo.consumeCode("h1", now)).toBeUndefined();
  });

  it("refuses an expired code", async () => {
    const repo = fakeMcpOAuthRepository();
    await repo.saveCode(code);
    expect(await repo.consumeCode("h1", later)).toBeUndefined();
  });
});
