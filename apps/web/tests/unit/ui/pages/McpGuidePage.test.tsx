import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { McpGuidePage } from "@/ui/pages/McpGuidePage";

describe("McpGuidePage", () => {
  it("shows the connection steps and the authorization header example", () => {
    render(<McpGuidePage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(screen.getByText("Authorization: Bearer agri_mcp_…")).toBeTruthy();
    expect(screen.getByText("npx @modelcontextprotocol/inspector")).toBeTruthy();
  });
});
