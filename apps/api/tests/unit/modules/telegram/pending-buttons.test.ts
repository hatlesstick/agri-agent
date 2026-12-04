import { describe, expect, it } from "vitest";
import { describePending } from "@/modules/telegram/domain/pending-buttons";

describe("describePending", () => {
  it("names the field and the exact changes for an update", () => {
    expect(describePending({ id: "a", type: "field.update", payload: { fieldName: "Wheat near Lyon", patch: { crop: "barley", areaHa: "20.00" } } })).toBe(
      "змінити поле «Wheat near Lyon»: культура → barley, площа, га → 20.00",
    );
  });

  it("names the field and warns that a delete cannot be undone", () => {
    expect(describePending({ id: "a", type: "field.delete", payload: { fieldName: "Wheat near Lyon" } })).toBe("видалити поле «Wheat near Lyon» (без відновлення)");
  });

  it("names the field to save", () => {
    expect(describePending({ id: "a", type: "field.save", payload: { name: "Barley" } })).toBe("зберегти поле «Barley»");
  });
});
