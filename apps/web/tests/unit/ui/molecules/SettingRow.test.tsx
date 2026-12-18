import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SettingRow } from "@/ui/molecules/SettingRow";

describe("SettingRow", () => {
  it("shows the setting name next to its control", () => {
    render(
      <SettingRow label="Мова">
        <button type="button">UA</button>
      </SettingRow>,
    );
    expect(screen.getByText("Мова")).toBeTruthy();
    expect(screen.getByRole("button", { name: "UA" })).toBeTruthy();
  });
});
