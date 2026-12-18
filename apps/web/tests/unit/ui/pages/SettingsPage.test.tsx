import { render, screen, within } from "@testing-library/react";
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
    const menu = screen.getByRole("navigation", { name: "Розділи налаштувань" });
    expect(within(menu).getByRole("link", { name: "Акаунт" }).getAttribute("href")).toBe("#account");
    expect(within(menu).getByRole("link", { name: "Конфіденційність" }).getAttribute("href")).toBe("#privacy");
    expect(within(menu).queryByRole("link", { name: "Підʼєднання" })).toBeNull();
    expect(within(menu).queryByRole("link", { name: "Ранкові сповіщення" })).toBeNull();
    expect(screen.getByRole("button", { name: "Видалити мої дані" })).toBeTruthy();
  });
});
