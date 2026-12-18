import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { AlertSettings } from "@agri/shared/contracts";
import { AlertSettingsForm } from "@/ui/organisms/AlertSettings/AlertSettingsForm";

const SWITCH_NAME = "Надсилати вікно обприскування щоранку";
const SETTINGS: AlertSettings = { enabled: true, sendAt: "07:00", timezone: "Europe/Kyiv", quietFrom: null, quietTo: null, channels: ["web"], locale: "uk" };
const OFF: AlertSettings = { ...SETTINGS, enabled: false };

function renderForm(overrides: Partial<Parameters<typeof AlertSettingsForm>[0]> = {}) {
  const onSave = vi.fn();
  render(<AlertSettingsForm settings={SETTINGS} saving={false} saved={false} saveFailed={false} onSave={onSave} {...overrides} />);
  return { onSave };
}

describe("AlertSettingsForm", () => {
  it("saves the chosen time and locale", async () => {
    const { onSave } = renderForm();
    fireEvent.change(screen.getByLabelText("Час надсилання"), { target: { value: "08:30" } });
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).toHaveBeenCalledWith({ ...SETTINGS, sendAt: "08:30" });
  });

  it("hides the schedule, channels and save button while alerts are off", () => {
    renderForm({ settings: OFF });
    expect(screen.getByRole("switch", { name: SWITCH_NAME }).getAttribute("aria-checked")).toBe("false");
    expect(screen.queryByLabelText("Час надсилання")).toBeNull();
    expect(screen.queryByRole("button", { name: "Зберегти" })).toBeNull();
  });

  it("turning alerts off saves at once with enabled false", async () => {
    const { onSave } = renderForm();
    await userEvent.click(screen.getByRole("switch", { name: SWITCH_NAME }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });

  it("turning alerts on shows the settings and saves at once", async () => {
    const { onSave } = renderForm({ settings: OFF });
    await userEvent.click(screen.getByRole("switch", { name: SWITCH_NAME }));
    expect(screen.getByLabelText("Час надсилання")).toBeTruthy();
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });

  it("uses native time inputs in quarter-hour steps for the send time", () => {
    renderForm();
    const sendAt = screen.getByLabelText("Час надсилання") as HTMLInputElement;
    expect(sendAt.type).toBe("time");
    expect(sendAt.step).toBe("900");
    expect(sendAt.value).toBe("07:00");
  });

  it("sends quiet hours only when the box is ticked", async () => {
    const { onSave } = renderForm();
    expect(screen.queryByLabelText("з")).toBeNull();
    await userEvent.click(screen.getByLabelText("Тихі години"));
    fireEvent.change(screen.getByLabelText("з"), { target: { value: "22:30" } });
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ quietFrom: "22:30", quietTo: "07:00" }));
  });

  it("shows a summary of the schedule while alerts are on", async () => {
    renderForm();
    expect(screen.getByText("Щоранку о 07:00, пояс Europe/Kyiv. Тихі години: вимкнено.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Час надсилання"), { target: { value: "09:15" } });
    await userEvent.click(screen.getByLabelText("Тихі години"));
    expect(screen.getByText("Щоранку о 09:15, пояс Europe/Kyiv. Тихі години: з 22:00 до 07:00.")).toBeTruthy();
  });

  it("explains what the switch does while alerts are off", () => {
    renderForm({ settings: OFF });
    expect(screen.getByText("Сповіщення вимкнено. Увімкніть, щоб налаштувати час і канали.")).toBeTruthy();
  });

  it("starts from the saved send time", () => {
    renderForm({ settings: { ...SETTINGS, sendAt: "18:45" } });
    expect((screen.getByLabelText("Час надсилання") as HTMLInputElement).value).toBe("18:45");
  });

  it("links the send time hint to its field", () => {
    renderForm();
    const hint = document.getElementById(screen.getByLabelText("Час надсилання").getAttribute("aria-describedby") ?? "");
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
