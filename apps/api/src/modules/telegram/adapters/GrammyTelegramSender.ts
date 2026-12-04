import { Api } from "grammy";
import type { TelegramSender } from "@/modules/telegram/telegram.types";

export class GrammyTelegramSender implements TelegramSender {
  private readonly api: Api;

  constructor(token: string) {
    this.api = new Api(token);
  }

  async sendText(chatId: number, text: string): Promise<void> {
    await this.api.sendMessage(chatId, text);
  }

  async typing(chatId: number): Promise<void> {
    await this.api.sendChatAction(chatId, "typing");
  }
}
