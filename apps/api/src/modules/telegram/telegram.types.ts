export type TelegramButton = { text: string; data: string };

export type TelegramSender = {
  sendText(chatId: number, text: string, rows?: TelegramButton[][]): Promise<void>;
  typing(chatId: number): Promise<void>;
  answerCallback(callbackId: string, text: string): Promise<void>;
  clearButtons(chatId: number, messageId: number): Promise<void>;
};

export type TelegramMessageEvent = {
  updateId: number;
  chatId: number;
  fromId: number;
  messageId: number;
  text: string | null;
  location: { latitude: number; longitude: number } | null;
};

export type TelegramCallbackEvent = {
  updateId: number;
  callbackId: string;
  chatId: number;
  fromId: number;
  messageId: number;
  data: string;
};
