import { describe, expect, it } from "vitest";
import nextConfig, { MCP_OAUTH_PATHS } from "../../next.config";

describe("next.config rewrites", () => {
  it("forwards the MCP and OAuth root paths to the API, with the /api rewrite first", async () => {
    const rewrites = await nextConfig.rewrites?.();
    const before = (rewrites as { beforeFiles: Array<{ source: string; destination: string }> }).beforeFiles;
    expect(before[0]).toEqual({ source: "/api/:path*", destination: expect.stringMatching(/\/:path\*$/) });
    for (const path of MCP_OAUTH_PATHS) {
      expect(before.some((rule) => rule.source === path)).toBe(true);
    }
    expect(before.find((rule) => rule.source === "/.well-known/:path*")?.destination).toMatch(/\/\.well-known\/:path\*$/);
  });
});
