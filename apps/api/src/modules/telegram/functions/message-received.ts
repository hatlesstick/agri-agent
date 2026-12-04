import { TELEGRAM_MESSAGE, type InngestClient } from "@/common/inngest";
import { splitForTelegram } from "@/modules/telegram/domain/split-message";
import { describePending, pendingRows } from "@/modules/telegram/domain/pending-buttons";
import { LINK_HELP, LINK_REPLY } from "@/modules/telegram/domain/link-replies";
import type { TelegramButton, TelegramMessageEvent, TelegramSender } from "@/modules/telegram/telegram.types";

const LOCATION_TTL_MS = 4 * 60 * 60 * 1000;

type PendingLike = { id: string; type: string; payload: Record<string, unknown> };

export type MessageReceivedDeps = {
  identities: { findOrCreateUser(input: { provider: "telegram"; externalId: string }): Promise<{ userId: string }> };
  conversations: { ensureChat(userId: string, externalChatId: string, now: Date): Promise<string> };
  replier: { answer(input: { userId: string; conversationId: string; text: string; now: Date }): Promise<string> };
  linker: { redeem(code: string, telegramUserId: string): Promise<"linked" | "same_user" | "invalid" | "not_mergeable"> };
  actions: {
    propose(input: { userId: string; channel: "telegram"; type: "field.save"; payload: Record<string, unknown>; expiresAt: Date; idempotencyKey: string }): Promise<PendingLike>;
    listAwaitingSince(userId: string, since: Date, now: Date): Promise<PendingLike[]>;
  };
  sender: TelegramSender;
};

export function createMessageReceived(client: InngestClient, { identities, conversations, replier, linker, actions, sender }: MessageReceivedDeps) {
  return client.createFunction(
    { id: "telegram-message-received", triggers: [{ event: TELEGRAM_MESSAGE }], concurrency: { limit: 1, key: "event.data.chatId" } },
    async ({ event, step }) => {
      const message = event.data as TelegramMessageEvent;
      const { userId } = await step.run("resolve-user", () =>
        identities.findOrCreateUser({ provider: "telegram", externalId: String(message.fromId) }),
      );
      const linkCommand = /^\/link(?:\s+([A-Za-z0-9]+))?\s*$/i.exec((message.text ?? "").trim());
      if (linkCommand) {
        const code = linkCommand[1];
        if (!code) {
          await step.run("reply-link-help", () => sender.sendText(message.chatId, LINK_HELP));
          return { chatId: message.chatId, link: "help" };
        }
        const outcome = await step.run("link", () => linker.redeem(code, userId));
        await step.run("reply-link", () => sender.sendText(message.chatId, LINK_REPLY[outcome]));
        return { chatId: message.chatId, link: outcome };
      }
      const conversationId = await step.run("resolve-chat", () => conversations.ensureChat(userId, String(message.chatId), new Date()));
      await step.run("typing", () => sender.typing(message.chatId).catch(() => undefined));

      if (message.location) {
        const { latitude, longitude } = message.location;
        const proposal = await step.run("propose-location", () =>
          actions.propose({
            userId,
            channel: "telegram",
            type: "field.save",
            payload: { name: `Місце ${latitude.toFixed(3)}, ${longitude.toFixed(3)}`, lat: latitude, lon: longitude },
            expiresAt: new Date(Date.now() + LOCATION_TTL_MS),
            idempotencyKey: `tg-location-${message.updateId}`,
          }),
        );
        const text = "Зберегти цю точку як поле? Назву можна змінити на вебі.\n\n1. " + describePending(proposal);
        await step.run("reply", () => sender.sendText(message.chatId, text, pendingRows([proposal])));
        return { chatId: message.chatId, pending: 1 };
      }

      const started = await step.run("start", () => new Date().toISOString());
      const reply = await step.run("answer", () =>
        replier.answer({ userId, conversationId, text: message.text ?? "", now: new Date() }),
      );
      const pending = await step.run("pending", () => actions.listAwaitingSince(userId, new Date(started), new Date()));
      const text = pending.length > 0 ? `${reply}\n\nПідтвердіть дію:\n${pending.map((item, index) => `${index + 1}. ${describePending(item)}`).join("\n")}` : reply;
      const rows: TelegramButton[][] = pendingRows(pending);
      await step.run("reply", async () => {
        const chunks = splitForTelegram(text);
        for (let index = 0; index < chunks.length; index += 1) {
          const last = index === chunks.length - 1;
          if (last && rows.length > 0) await sender.sendText(message.chatId, chunks[index], rows);
          else await sender.sendText(message.chatId, chunks[index]);
        }
      });
      return { chatId: message.chatId, pending: pending.length };
    },
  );
}
