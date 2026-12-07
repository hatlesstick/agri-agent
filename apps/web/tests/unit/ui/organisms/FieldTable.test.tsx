import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FieldTable } from "@/ui/organisms/FieldTable";

describe("FieldTable", () => {
  it("explains how the first field will appear when there are none", () => {
    render(<FieldTable fields={[]} />);
    expect(screen.getByText("Поля ще не додані")).toBeTruthy();
    expect(screen.getByText(/Спитайте в чаті/)).toBeTruthy();
  });

  it("lists fields as a table with a header row", () => {
    render(<FieldTable fields={[{ id: "f1", name: "Північ", crop: "Пшениця", areaHa: 42, notes: null }]} />);
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Поле" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Пшениця" })).toBeTruthy();
  });
});

describe("FieldTable numbers", () => {
  it("shows areas with two decimals so the column lines up", () => {
    render(
      <FieldTable
        fields={[
          { id: "f1", name: "Північ", crop: null, areaHa: 12.5, notes: null },
          { id: "f2", name: "Південь", crop: null, areaHa: 8, notes: null },
        ]}
      />,
    );
    expect(screen.getByRole("cell", { name: "12,50" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "8,00" })).toBeTruthy();
  });

  it("labels the area column with its unit", () => {
    render(<FieldTable fields={[{ id: "f1", name: "Північ", crop: null, areaHa: null, notes: null }]} />);
    expect(screen.getByRole("columnheader", { name: "Площа, га" })).toBeTruthy();
  });
});

describe("FieldTable loading and failure", () => {
  it("shows table-shaped skeleton rows, not the empty state, while fields load", () => {
    const { container } = render(<FieldTable fields={[]} loading />);
    expect(screen.queryByText("Поля ще не додані")).toBeNull();
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getByRole("columnheader", { name: "Поле" })).toBeTruthy();
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("shows an error, not the empty state, when fields fail to load", () => {
    render(<FieldTable fields={[]} failed />);
    expect(screen.queryByText("Поля ще не додані")).toBeNull();
    expect(screen.getByText("Не вдалося завантажити поля. Спробуйте пізніше.")).toBeTruthy();
  });
});

describe("FieldTable editing", () => {
  it("calls onEdit with the row when its edit button is pressed", async () => {
    const onEdit = vi.fn();
    render(<FieldTable fields={[{ id: "f1", name: "Північ", crop: null, areaHa: null, notes: null }]} onEdit={onEdit} />);
    await userEvent.click(screen.getByRole("button", { name: "Редагувати" }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: "f1", name: "Північ" }));
  });
});
