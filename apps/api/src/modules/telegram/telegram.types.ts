export type TelegramSender = {
  sendText(chatId: number, text: string): Promise<void>;
  typing(chatId: number): Promise<void>;
};

export type TelegramMessageEvent = {
  updateId: number;
  chatId: number;
  fromId: number;
  messageId: number;
  text: string;
};
