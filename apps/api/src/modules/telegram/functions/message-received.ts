import { TELEGRAM_MESSAGE, type InngestClient } from "@/common/inngest";
import { splitForTelegram } from "@/modules/telegram/domain/split-message";
import type { TelegramMessageEvent, TelegramSender } from "@/modules/telegram/telegram.types";

export type MessageReceivedDeps = {
  identities: { findOrCreateUser(input: { provider: "telegram"; externalId: string }): Promise<{ userId: string }> };
  conversations: { ensureChat(userId: string, externalChatId: string, now: Date): Promise<string> };
  replier: { answer(input: { userId: string; conversationId: string; text: string; now: Date }): Promise<string> };
  sender: TelegramSender;
};

export function createMessageReceived(client: InngestClient, { identities, conversations, replier, sender }: MessageReceivedDeps) {
  return client.createFunction(
    { id: "telegram-message-received", triggers: [{ event: TELEGRAM_MESSAGE }], concurrency: { limit: 1, key: "event.data.chatId" } },
    async ({ event, step }) => {
      const message = event.data as TelegramMessageEvent;
      const { userId } = await step.run("resolve-user", () =>
        identities.findOrCreateUser({ provider: "telegram", externalId: String(message.fromId) }),
      );
      const conversationId = await step.run("resolve-chat", () => conversations.ensureChat(userId, String(message.chatId), new Date()));
      await step.run("typing", () => sender.typing(message.chatId).catch(() => undefined));
      const reply = await step.run("answer", () =>
        replier.answer({ userId, conversationId, text: message.text, now: new Date() }),
      );
      await step.run("reply", async () => {
        for (const chunk of splitForTelegram(reply)) await sender.sendText(message.chatId, chunk);
      });
      return { chatId: message.chatId, parts: splitForTelegram(reply).length };
    },
  );
}
