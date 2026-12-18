import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AccountMenu } from "@/ui/molecules/AccountMenu";

const BASE = { me: null, providers: [] as never[], returnTo: "/", authError: undefined, menuOpen: false, onToggle: () => {}, onSignOut: () => {} };

describe("AccountMenu unread badge", () => {
  it("shows the number of unread alerts on the account button", () => {
    render(<AccountMenu {...BASE} unread={3} />);
    expect(screen.getByTestId("alerts-unread-badge").textContent).toBe("3");
  });

  it("shows no badge when nothing is unread", () => {
    render(<AccountMenu {...BASE} unread={0} />);
    expect(screen.queryByTestId("alerts-unread-badge")).toBeNull();
  });
});

describe("AccountMenu settings entry", () => {
  it("links to the settings page from the menu for guests", () => {
    render(<AccountMenu {...BASE} menuOpen />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("link", { name: "Налаштування" }).getAttribute("href")).toBe("/settings");
  });

  it("does not render the settings controls inside the menu", () => {
    render(<AccountMenu {...BASE} menuOpen />);
    expect(screen.queryByRole("group", { name: "Тема" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Мова" })).toBeNull();
  });
});
