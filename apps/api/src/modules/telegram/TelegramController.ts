import { Body, Controller, Headers, HttpCode, Inject, Post } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { problem } from "@/common/errors";
import { API_ENV, type ApiEnv } from "@/config";
import { secretsMatch } from "@/modules/telegram/domain/secret";
import { TelegramService } from "@/modules/telegram/TelegramService";

@ApiTags("telegram")
@Controller("telegram")
export class TelegramController {
  constructor(
    @Inject(TelegramService) private readonly telegram: TelegramService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  @Post("webhook")
  @HttpCode(200)
  async webhook(@Body() body: unknown, @Headers("x-telegram-bot-api-secret-token") secret?: string): Promise<{ ok: true; outcome: "ignored" | "queued" }> {
    const expected = this.env.TELEGRAM_WEBHOOK_SECRET;
    if (!expected || !this.env.TELEGRAM_BOT_TOKEN) throw problem("not_found", 404);
    if (!secretsMatch(expected, secret)) throw problem("forbidden", 403);
    return { ok: true, outcome: await this.telegram.accept(body) };
  }
}
