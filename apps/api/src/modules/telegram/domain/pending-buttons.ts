import type { TelegramButton } from "@/modules/telegram/telegram.types";

type PendingLike = { id: string; type: string; payload: Record<string, unknown> };

const FIELD_LABELS: Record<string, string> = { name: "назва", crop: "культура", areaHa: "площа, га", notes: "нотатки" };

function changesOf(patch: unknown): string {
  if (!patch || typeof patch !== "object") return "";
  return Object.entries(patch as Record<string, unknown>)
    .filter(([key]) => key in FIELD_LABELS)
    .map(([key, value]) => `${FIELD_LABELS[key]} → ${value === null || value === "" ? "порожньо" : String(value)}`)
    .join(", ");
}

export function describePending(action: PendingLike): string {
  const name = String(action.payload.fieldName ?? action.payload.name ?? "");
  if (action.type === "field.save") return `зберегти поле «${String(action.payload.name ?? "")}»`;
  if (action.type === "field.update") {
    const changes = changesOf(action.payload.patch);
    return `змінити поле «${name}»${changes ? `: ${changes}` : ""}`;
  }
  if (action.type === "field.delete") return `видалити поле «${name}» (без відновлення)`;
  return "виконати дію";
}

export function pendingRows(actions: PendingLike[]): TelegramButton[][] {
  return actions.map((action) => [
    { text: "✅ Підтвердити", data: `ok:${action.id}` },
    { text: "❌ Відхилити", data: `no:${action.id}` },
  ]);
}
