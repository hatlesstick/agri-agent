import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsPage } from "@/ui/pages/SettingsPage";

function respond(body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } }));
}

describe("SettingsPage", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/settings");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows account and privacy sections, and the connection sections only for a signed-in user", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/me")) return respond({ signedIn: false, providers: [] });
        if (url.includes("/api/auth/providers")) return respond({ providers: [] });
        return respond({});
      }),
    );
    render(<SettingsPage />);
    const tablist = screen.getByRole("tablist", { name: "Розділи налаштувань" });
    const tabs = within(tablist).getAllByRole("tab").map((tab) => tab.textContent);
    expect(tabs).toEqual(["Акаунт", "Конфіденційність"]);
    expect(screen.queryByRole("button", { name: "Видалити мої дані" })).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: "Конфіденційність" }));
    expect(screen.getByRole("button", { name: "Видалити мої дані" })).toBeTruthy();
  });
});
