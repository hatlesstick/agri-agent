import { z } from "zod";
import type { TelegramCallbackEvent, TelegramMessageEvent } from "@/modules/telegram/telegram.types";

const privateChat = z.looseObject({ id: z.number().int(), type: z.string() });
const from = z.looseObject({ id: z.number().int() });

const updateSchema = z.looseObject({
  update_id: z.number().int(),
  message: z
    .looseObject({
      message_id: z.number().int(),
      chat: privateChat,
      from: from.optional(),
      text: z.string().optional(),
      location: z.looseObject({ latitude: z.number(), longitude: z.number() }).optional(),
    })
    .optional(),
  callback_query: z
    .looseObject({
      id: z.string(),
      from,
      data: z.string().optional(),
      message: z.looseObject({ message_id: z.number().int(), chat: privateChat }).optional(),
    })
    .optional(),
});

export type ParsedTelegramUpdate = { kind: "message"; event: TelegramMessageEvent } | { kind: "callback"; event: TelegramCallbackEvent };

export function parseTelegramUpdate(body: unknown): ParsedTelegramUpdate | null {
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return null;
  const update = parsed.data;
  const message = update.message;
  if (message && message.chat.type === "private" && message.from && (message.text !== undefined || message.location !== undefined)) {
    return {
      kind: "message",
      event: {
        updateId: update.update_id,
        chatId: message.chat.id,
        fromId: message.from.id,
        messageId: message.message_id,
        text: message.text ?? null,
        location: message.location ? { latitude: message.location.latitude, longitude: message.location.longitude } : null,
      },
    };
  }
  const query = update.callback_query;
  if (query && query.message && query.message.chat.type === "private" && query.data !== undefined) {
    return {
      kind: "callback",
      event: {
        updateId: update.update_id,
        callbackId: query.id,
        chatId: query.message.chat.id,
        fromId: query.from.id,
        messageId: query.message.message_id,
        data: query.data,
      },
    };
  }
  return null;
}
