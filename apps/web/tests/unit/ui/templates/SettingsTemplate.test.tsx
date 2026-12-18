import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SettingsTemplate } from "@/ui/templates/SettingsTemplate";

const SECTIONS = [
  { id: "account", title: "Акаунт", children: <p>тема</p> },
  { id: "alerts", title: "Сповіщення", children: <p>розклад</p> },
  { id: "privacy", title: "Конфіденційність", children: <p>видалення</p> },
];

function renderTemplate() {
  return render(<SettingsTemplate title="Налаштування" navLabel="Розділи налаштувань" sections={SECTIONS} />);
}

describe("SettingsTemplate", () => {
  beforeEach(() => window.history.replaceState(null, "", "/"));
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("renders the sections as tabs and only the selected panel", () => {
    renderTemplate();
    expect(screen.getByRole("heading", { level: 1, name: "Налаштування" })).toBeTruthy();
    const tablist = screen.getByRole("tablist", { name: "Розділи налаштувань" });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Акаунт", "Сповіщення", "Конфіденційність"]);
    expect(tabs.map((tab) => tab.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].getAttribute("aria-selected")).toBe("false");
    const panel = screen.getByRole("tabpanel", { name: "Акаунт" });
    expect(panel.textContent).toContain("тема");
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.queryByText("видалення")).toBeNull();
  });

  it("moves the selection with the arrow keys, Home and End, wrapping around", async () => {
    renderTemplate();
    await userEvent.click(screen.getByRole("tab", { name: "Акаунт" }));
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Сповіщення" }).getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Сповіщення" }));
    expect(screen.getByRole("tabpanel").textContent).toContain("розклад");
    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tabpanel").textContent).toContain("видалення");
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tabpanel").textContent).toContain("тема");
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tabpanel").textContent).toContain("видалення");
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tabpanel").textContent).toContain("тема");
  });

  it("selects the section named in the URL hash and keeps the hash in sync", async () => {
    window.history.replaceState(null, "", "#privacy");
    renderTemplate();
    expect(screen.getByRole("tab", { name: "Конфіденційність" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toContain("видалення");
    await userEvent.click(screen.getByRole("tab", { name: "Акаунт" }));
    expect(window.location.hash).toBe("#account");
  });

  it("falls back to the first section when the hash matches none", () => {
    window.history.replaceState(null, "", "#unknown");
    renderTemplate();
    expect(screen.getByRole("tab", { name: "Акаунт" }).getAttribute("aria-selected")).toBe("true");
  });
});
