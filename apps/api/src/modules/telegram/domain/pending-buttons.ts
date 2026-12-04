import type { TelegramButton } from "@/modules/telegram/telegram.types";

type PendingLike = { id: string; type: string; payload: Record<string, unknown> };

export function describePending(action: PendingLike): string {
  if (action.type === "field.save") return `зберегти поле «${String(action.payload.name ?? "")}»`;
  if (action.type === "field.update") return "змінити поле";
  if (action.type === "field.delete") return "видалити поле";
  return "виконати дію";
}

export function pendingRows(actions: PendingLike[]): TelegramButton[][] {
  return actions.map((action) => [
    { text: "✅ Підтвердити", data: `ok:${action.id}` },
    { text: "❌ Відхилити", data: `no:${action.id}` },
  ]);
}
