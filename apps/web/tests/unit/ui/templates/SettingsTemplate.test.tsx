import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SettingsTemplate } from "@/ui/templates/SettingsTemplate";

const SECTIONS = [
  { id: "account", title: "Акаунт", children: <p>тема</p> },
  { id: "privacy", title: "Конфіденційність", children: <p>видалення</p> },
];

describe("SettingsTemplate", () => {
  it("lists every section in the side menu and links it by anchor", () => {
    render(<SettingsTemplate title="Налаштування" navLabel="Розділи налаштувань" sections={SECTIONS} />);
    const menu = screen.getByRole("navigation", { name: "Розділи налаштувань" });
    expect(within(menu).getByRole("link", { name: "Акаунт" }).getAttribute("href")).toBe("#account");
    expect(within(menu).getByRole("link", { name: "Конфіденційність" }).getAttribute("href")).toBe("#privacy");
  });

  it("renders each section under its heading in the given order", () => {
    render(<SettingsTemplate title="Налаштування" navLabel="Розділи налаштувань" sections={SECTIONS} />);
    expect(screen.getByRole("heading", { level: 1, name: "Налаштування" })).toBeTruthy();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
    expect(headings).toEqual(["Акаунт", "Конфіденційність"]);
    expect(screen.getByRole("region", { name: "Акаунт" }).textContent).toContain("тема");
  });
});
