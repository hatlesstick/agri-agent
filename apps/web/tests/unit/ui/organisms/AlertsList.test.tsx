import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AlertItem } from "@agri/shared/contracts";
import { AlertsList } from "@/ui/organisms/AlertsList";

const UNREAD: AlertItem = { id: "11111111-1111-4111-8111-111111111111", localDate: "2026-12-17", channel: "web", content: "Північне: вікно 08:00–11:00", sentAt: "2026-12-17T05:31:00.000Z", readAt: null };
const READ: AlertItem = { ...UNREAD, id: "22222222-2222-4222-8222-222222222222", localDate: "2026-12-16", content: "Вчора: без вікна", readAt: "2026-12-16T09:00:00.000Z" };

describe("AlertsList", () => {
  it("shows the unread count and the content of each alert", () => {
    render(<AlertsList alerts={[UNREAD, READ]} unread={1} marking={false} onMarkRead={() => {}} />);
    expect(screen.getByText("Нових: 1")).toBeTruthy();
    expect(screen.getByText("Північне: вікно 08:00–11:00")).toBeTruthy();
    expect(screen.getByText("Вчора: без вікна")).toBeTruthy();
  });

  it("offers mark-as-read only for unread alerts", async () => {
    const onMarkRead = vi.fn();
    render(<AlertsList alerts={[UNREAD, READ]} unread={1} marking={false} onMarkRead={onMarkRead} />);
    expect(screen.getAllByRole("button", { name: "Позначити прочитаним" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Позначити прочитаним" }));
    expect(onMarkRead).toHaveBeenCalledWith(UNREAD.id);
  });

  it("says so when there are no alerts", () => {
    render(<AlertsList alerts={[]} unread={0} marking={false} onMarkRead={() => {}} />);
    expect(screen.getByText(/Поки немає сповіщень/)).toBeTruthy();
  });
});
