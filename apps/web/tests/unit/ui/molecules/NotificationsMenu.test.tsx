import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NotificationsMenu } from "@/ui/molecules/NotificationsMenu";

const BASE = { open: false, onToggle: () => {} };

describe("NotificationsMenu unread badge", () => {
  it("shows the number of unread alerts on the bell", () => {
    render(<NotificationsMenu {...BASE} unread={3}>{null}</NotificationsMenu>);
    expect(screen.getByTestId("alerts-unread-badge").textContent).toBe("3");
  });

  it("shows no badge when nothing is unread", () => {
    render(<NotificationsMenu {...BASE} unread={0}>{null}</NotificationsMenu>);
    expect(screen.queryByTestId("alerts-unread-badge")).toBeNull();
  });

  it("is not clipped by an overflow-hidden parent button", () => {
    render(<NotificationsMenu {...BASE} unread={2}>{null}</NotificationsMenu>);
    const bell = screen.getByRole("button", { name: "Сповіщення" });
    expect(bell.className).not.toMatch(/overflow-hidden/);
  });
});

describe("NotificationsMenu panel", () => {
  it("renders the alerts only while open", () => {
    const { rerender } = render(
      <NotificationsMenu {...BASE} unread={0}>
        <p>Список сповіщень</p>
      </NotificationsMenu>,
    );
    expect(screen.queryByText("Список сповіщень")).toBeNull();
    rerender(
      <NotificationsMenu {...BASE} open unread={0}>
        <p>Список сповіщень</p>
      </NotificationsMenu>,
    );
    expect(screen.getByRole("dialog", { name: "Сповіщення" })).toBeTruthy();
    expect(screen.getByText("Список сповіщень")).toBeTruthy();
  });
});
