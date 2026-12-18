import { GrammyError } from "grammy";
import type { AlertChannelSender, SendResult } from "@/modules/alerts";
import type { IdentitiesPort } from "@/modules/identity";
import type { TelegramSender } from "@/modules/telegram/telegram.types";

export function classifySendError(error: unknown): SendResult {
  if (error instanceof GrammyError) {
    if (error.error_code === 403) return { outcome: "failed", reason: "blocked" };
    if (error.error_code === 429) return { outcome: "retry", retryAfterSeconds: error.parameters?.retry_after ?? 1 };
    if (error.error_code >= 500) return { outcome: "uncertain" };
    return { outcome: "failed", reason: "rejected" };
  }
  return { outcome: "uncertain" };
}

export class TelegramAlertSender implements AlertChannelSender {
  constructor(
    private readonly sender: TelegramSender,
    private readonly identities: Pick<IdentitiesPort, "findExternalId">,
  ) {}

  async send({ userId, text }: { userId: string; text: string }): Promise<SendResult> {
    const externalId = await this.identities.findExternalId(userId, "telegram");
    if (!externalId) return { outcome: "failed", reason: "no_recipient" };
    try {
      await this.sender.sendText(Number(externalId), text);
      return { outcome: "sent" };
    } catch (error) {
      return classifySendError(error);
    }
  }
}
