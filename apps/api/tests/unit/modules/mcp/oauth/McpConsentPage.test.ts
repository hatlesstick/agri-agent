import { describe, expect, it } from "vitest";
import { isLoopbackHost, renderConsentPage } from "@/modules/mcp/oauth/McpConsentPage";

const base = { clientName: "Claude", params: [] as Array<[string, string]>, action: "/mcp/consent", cancelUrl: "https://a.test/cb?error=access_denied", locale: "en" as const };

describe("consent page", () => {
  it("treats loopback hosts as local, with or without a port", () => {
    expect(isLoopbackHost("localhost:50549")).toBe(true);
    expect(isLoopbackHost("127.0.0.1:8080")).toBe(true);
    expect(isLoopbackHost("[::1]:3000")).toBe(true);
    expect(isLoopbackHost("claude.ai")).toBe(false);
    expect(isLoopbackHost("localhost.evil.test")).toBe(false);
  });

  it("shows the redirect host when one is given", () => {
    expect(renderConsentPage({ ...base, redirectHost: "claude.ai" })).toContain("<strong>claude.ai</strong>");
  });

  it("omits the redirect line for a loopback redirect", () => {
    expect(renderConsentPage({ ...base })).not.toContain("returns to");
    expect(renderConsentPage({ ...base })).not.toContain("повернеться");
  });
});
