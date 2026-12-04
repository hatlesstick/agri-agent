import { Inject, Injectable } from "@nestjs/common";
import { INNGEST_CLIENT, TELEGRAM_CALLBACK, TELEGRAM_MESSAGE, type InngestClient } from "@/common/inngest";
import { parseTelegramUpdate } from "@/modules/telegram/validation/telegram-update";

@Injectable()
export class TelegramService {
  constructor(@Inject(INNGEST_CLIENT) private readonly client: InngestClient) {}

  async accept(update: unknown): Promise<"ignored" | "queued"> {
    const parsed = parseTelegramUpdate(update);
    if (!parsed) return "ignored";
    if (parsed.kind === "message") {
      await this.client.send({ id: `tg-${parsed.event.updateId}`, name: TELEGRAM_MESSAGE, data: parsed.event });
    } else {
      await this.client.send({ id: `tg-cb-${parsed.event.updateId}`, name: TELEGRAM_CALLBACK, data: parsed.event });
    }
    return "queued";
  }
}
