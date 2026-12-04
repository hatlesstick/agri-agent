import { TELEGRAM_CALLBACK, type InngestClient } from "@/common/inngest";
import type { ActionExecutor, DecideResult, Decision } from "@/modules/approvals";
import type { TelegramCallbackEvent, TelegramSender } from "@/modules/telegram/telegram.types";

const DATA = /^(ok|no):([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export type CallbackReceivedDeps = {
  identities: { findOrCreateUser(input: { provider: "telegram"; externalId: string }): Promise<{ userId: string }> };
  decider: { decide(input: { userId: string; actionId: string; decision: Decision; now: Date; executors: Record<string, ActionExecutor> }): Promise<DecideResult> };
  executors: Record<string, ActionExecutor>;
  sender: TelegramSender;
};

const REASON_TEXT: Record<Exclude<DecideResult, { ok: true; action: unknown }>["reason"], string> = {
  not_found: "Пропозицію не знайдено.",
  not_awaiting: "Цю дію вже оброблено.",
  expired: "Строк підтвердження минув.",
  execution_failed: "Не вдалося виконати. Спробуйте ще раз або перевірте на вебі.",
};

export function createCallbackReceived(client: InngestClient, { identities, decider, executors, sender }: CallbackReceivedDeps) {
  return client.createFunction({ id: "telegram-callback-received", triggers: [{ event: TELEGRAM_CALLBACK }] }, async ({ event, step }) => {
    const callback = event.data as TelegramCallbackEvent;
    const match = DATA.exec(callback.data);
    if (!match) {
      await step.run("answer-invalid", () => sender.answerCallback(callback.callbackId, "Невідома дія."));
      return { outcome: "invalid" as const };
    }
    const decision: Decision = match[1].toLowerCase() === "ok" ? "confirmed" : "rejected";
    const actionId = match[2];
    const { userId } = await step.run("resolve-user", () =>
      identities.findOrCreateUser({ provider: "telegram", externalId: String(callback.fromId) }),
    );
    const result = await step.run("decide", () => decider.decide({ userId, actionId, decision, now: new Date(), executors }));
    const text = result.ok ? (decision === "confirmed" ? "Готово ✅" : "Скасовано.") : REASON_TEXT[result.reason];
    await step.run("answer", () => sender.answerCallback(callback.callbackId, text));
    if (result.ok) await step.run("clear-buttons", () => sender.clearButtons(callback.chatId, callback.messageId).catch(() => undefined));
    return { outcome: result.ok ? ("decided" as const) : result.reason };
  });
}
