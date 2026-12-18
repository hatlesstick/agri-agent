import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AlertSettings } from "@agri/shared/contracts";
import { AlertSettingsForm } from "@/ui/organisms/AlertSettings/AlertSettingsForm";

const SETTINGS: AlertSettings = { enabled: false, sendAt: "07:00", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web"], locale: "uk" };

function renderForm(overrides: Partial<Parameters<typeof AlertSettingsForm>[0]> = {}) {
  const onSave = vi.fn();
  render(<AlertSettingsForm settings={SETTINGS} saving={false} saved={false} saveFailed={false} onSave={onSave} {...overrides} />);
  return { onSave };
}

describe("AlertSettingsForm", () => {
  it("saves the current choices with the chosen time and locale", async () => {
    const { onSave } = renderForm();
    await userEvent.click(screen.getByLabelText("Надсилати вікно обприскування щоранку"));
    await userEvent.selectOptions(screen.getByLabelText("Час надсилання"), "08:30");
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).toHaveBeenCalledWith({ ...SETTINGS, enabled: true, sendAt: "08:30" });
  });

  it("sends quiet hours only when the box is ticked", async () => {
    const { onSave } = renderForm();
    await userEvent.click(screen.getByLabelText("Тихі години"));
    await userEvent.selectOptions(screen.getByLabelText("з"), "22:30");
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ quietFrom: "22:30", quietTo: "07:00" }));
  });

  it("offers every quarter-hour of the day as a send time", () => {
    renderForm();
    const options = Array.from((screen.getByLabelText("Час надсилання") as HTMLSelectElement).options).map((option) => option.value);
    expect(options[0]).toBe("00:00");
    expect(options.at(-1)).toBe("23:45");
    expect(options).toHaveLength(96);
  });

  it("shows the current schedule in a summary that follows the choices", async () => {
    renderForm();
    expect(screen.getByText("Щоранку о 07:00, пояс Europe/Kyiv. Тихі години: вимкнено.")).toBeTruthy();
    await userEvent.selectOptions(screen.getByLabelText("Час надсилання"), "09:15");
    await userEvent.click(screen.getByLabelText("Тихі години"));
    expect(screen.getByText("Щоранку о 09:15, пояс Europe/Kyiv. Тихі години: з 22:00 до 07:00.")).toBeTruthy();
  });

  it("links the send time hint to its field", () => {
    renderForm();
    const select = screen.getByLabelText("Час надсилання");
    const hint = document.getElementById(select.getAttribute("aria-describedby") ?? "");
    expect(hint?.textContent).toContain("чверть години");
  });

  it("does not save without at least one channel", async () => {
    const { onSave } = renderForm({ settings: { ...SETTINGS, channels: [] } });
    expect(screen.getByRole("button", { name: "Зберегти" }).hasAttribute("disabled")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows the save error", () => {
    renderForm({ saveFailed: true });
    expect(screen.getByRole("alert").textContent).toContain("Не вдалося зберегти");
  });
});
