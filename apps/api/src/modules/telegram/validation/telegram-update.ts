import { z } from "zod";
import type { TelegramMessageEvent } from "@/modules/telegram/telegram.types";

const updateSchema = z.looseObject({
  update_id: z.number().int(),
  message: z
    .looseObject({
      message_id: z.number().int(),
      chat: z.looseObject({ id: z.number().int(), type: z.string() }),
      from: z.looseObject({ id: z.number().int() }).optional(),
      text: z.string().optional(),
    })
    .optional(),
});

export function parseTelegramUpdate(body: unknown): TelegramMessageEvent | null {
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return null;
  const message = parsed.data.message;
  if (!message || message.chat.type !== "private" || !message.from || message.text === undefined) return null;
  return {
    updateId: parsed.data.update_id,
    chatId: message.chat.id,
    fromId: message.from.id,
    messageId: message.message_id,
    text: message.text,
  };
}
