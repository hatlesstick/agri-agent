import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FieldEditDialog } from "@/ui/organisms/FieldEditDialog";

const FIELD = { id: "f1", name: "Північ", crop: "Пшениця", areaHa: 42, notes: null };

describe("FieldEditDialog", () => {
  it("saves trimmed values, with an empty area and notes as null", async () => {
    const onSave = vi.fn();
    render(<FieldEditDialog field={FIELD} saving={false} error={null} onSave={onSave} onClose={() => {}} />);
    const name = screen.getByLabelText("Назва") as HTMLInputElement;
    await userEvent.clear(name);
    await userEvent.type(name, "  Північ 2  ");
    await userEvent.clear(screen.getByLabelText("Культура"));
    await userEvent.clear(screen.getByLabelText("Площа, га"));
    await userEvent.click(screen.getByRole("button", { name: "Зберегти" }));
    expect(onSave).toHaveBeenCalledWith({ name: "Північ 2", crop: null, areaHa: null, notes: null });
  });

  it("explains a name clash next to the form", () => {
    render(<FieldEditDialog field={FIELD} saving={false} error="name_taken" onSave={() => {}} onClose={() => {}} />);
    expect(screen.getByRole("alert").textContent).toBe("Поле з такою назвою вже є.");
  });

  it("keeps the form locked and says it is saving while the save is in flight", () => {
    render(<FieldEditDialog field={FIELD} saving error={null} onSave={() => {}} onClose={() => {}} />);
    const save = screen.getByRole("button", { name: "Зберігаємо…" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByLabelText("Назва").matches(":disabled")).toBe(true);
    expect((screen.getByRole("button", { name: "Скасувати" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
