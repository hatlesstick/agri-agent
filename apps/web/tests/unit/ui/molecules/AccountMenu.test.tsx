import { render, screen } from "@testing-library/react";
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
