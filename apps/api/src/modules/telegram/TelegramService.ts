import { Inject, Injectable } from "@nestjs/common";
import { INNGEST_CLIENT, TELEGRAM_MESSAGE, type InngestClient } from "@/common/inngest";
import { parseTelegramUpdate } from "@/modules/telegram/validation/telegram-update";

@Injectable()
export class TelegramService {
  constructor(@Inject(INNGEST_CLIENT) private readonly client: InngestClient) {}

  async accept(update: unknown): Promise<"ignored" | "queued"> {
    const event = parseTelegramUpdate(update);
    if (!event) return "ignored";
    await this.client.send({ id: `tg-${event.updateId}`, name: TELEGRAM_MESSAGE, data: event });
    return "queued";
  }
}
