import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { NavLinks } from "@/ui/molecules/NavLinks";

describe("NavLinks", () => {
  afterEach(() => window.history.replaceState({}, "", "/"));

  it("marks the current screen with aria-current", () => {
    window.history.replaceState({}, "", "/fields");
    render(<NavLinks variant="sidebar" />);
    expect(screen.getByRole("link", { name: "Поля" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Сьогодні" }).getAttribute("aria-current")).toBeNull();
  });

  it("does not mark Today as current on other screens", () => {
    window.history.replaceState({}, "", "/chat");
    render(<NavLinks variant="sidebar" />);
    expect(screen.getByRole("link", { name: "Чат" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Сьогодні" }).getAttribute("aria-current")).toBeNull();
  });

  it("links to the MCP connection guide", () => {
    window.history.replaceState({}, "", "/mcp-guide");
    render(<NavLinks variant="top" />);
    const link = screen.getByRole("link", { name: "MCP" });
    expect(link.getAttribute("href")).toBe("/mcp-guide");
    expect(link.getAttribute("aria-current")).toBe("page");
  });

  it("links to the settings page in the side navigation", () => {
    window.history.replaceState({}, "", "/settings");
    render(<NavLinks variant="sidebar" />);
    const link = screen.getByRole("link", { name: "Налаштування" });
    expect(link.getAttribute("href")).toBe("/settings");
    expect(link.getAttribute("aria-current")).toBe("page");
  });

  it("keeps the phone tabs to the five core screens", () => {
    render(<NavLinks variant="tabs" />);
    expect(screen.queryByRole("link", { name: "Налаштування" })).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });
});
