import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { McpGuidePage } from "@/ui/pages/McpGuidePage";

describe("McpGuidePage", () => {
  it("shows the connection steps with the server address and the Claude Code command", () => {
    render(<McpGuidePage />);
    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(6);
    expect(screen.getAllByText(/agri-agent-m\.vercel\.app\/mcp/).length).toBeGreaterThan(0);
    expect(screen.getByText("claude mcp add --transport http agri https://agri-agent-m.vercel.app/mcp")).toBeTruthy();
  });
});
