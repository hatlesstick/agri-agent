import { Api, InlineKeyboard } from "grammy";
import type { TelegramButton, TelegramSender } from "@/modules/telegram/telegram.types";

function keyboard(rows: TelegramButton[][]): InlineKeyboard {
  const board = new InlineKeyboard();
  rows.forEach((row, index) => {
    if (index > 0) board.row();
    for (const button of row) board.text(button.text, button.data);
  });
  return board;
}

export class GrammyTelegramSender implements TelegramSender {
  private readonly api: Api;

  constructor(token: string) {
    this.api = new Api(token);
  }

  async sendText(chatId: number, text: string, rows?: TelegramButton[][]): Promise<void> {
    if (rows && rows.length > 0) {
      await this.api.sendMessage(chatId, text, { reply_markup: keyboard(rows) });
      return;
    }
    await this.api.sendMessage(chatId, text);
  }

  async typing(chatId: number): Promise<void> {
    await this.api.sendChatAction(chatId, "typing");
  }

  async answerCallback(callbackId: string, text: string): Promise<void> {
    await this.api.answerCallbackQuery(callbackId, { text });
  }

  async clearButtons(chatId: number, messageId: number): Promise<void> {
    await this.api.editMessageReplyMarkup(chatId, messageId, { reply_markup: { inline_keyboard: [] } });
  }
}
