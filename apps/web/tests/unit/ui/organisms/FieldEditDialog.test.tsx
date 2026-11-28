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
});
