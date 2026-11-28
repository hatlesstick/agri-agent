import { fieldSchema, fieldsListSchema, type Field, type FieldEdit, type FieldsList } from "@agri/shared/contracts";

export const fieldKeys = {
  list: ["fields", "list"] as const,
};

export async function fetchFields(): Promise<FieldsList> {
  const response = await fetch("/api/fields", { cache: "no-store" });
  if (!response.ok) throw new Error(`fields request failed: ${response.status}`);
  return fieldsListSchema.parse(await response.json());
}

export class FieldRequestError extends Error {
  constructor(readonly status: number) {
    super(`field request failed: ${status}`);
    this.name = "FieldRequestError";
  }
}

export async function updateField(id: string, edit: FieldEdit): Promise<Field> {
  const response = await fetch(`/api/fields/${encodeURIComponent(id)}`, {
    method: "PATCH",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(edit),
  });
  if (!response.ok) throw new FieldRequestError(response.status);
  return fieldSchema.parse(await response.json());
}
