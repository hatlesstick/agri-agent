import { Module } from "@nestjs/common";
import { API_ENV, type ApiEnv } from "@/config";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { AgentModule } from "@/modules/agent";
import { ConversationsModule, ConversationsService } from "@/modules/conversations";
import { IDENTITIES_REPOSITORY, IdentityModule } from "@/modules/identity";
import { UsageModule } from "@/modules/usage";
import { GrammyTelegramSender } from "@/modules/telegram/adapters/GrammyTelegramSender";
import { createMessageReceived } from "@/modules/telegram/functions/message-received";
import { TelegramAgentReply } from "@/modules/telegram/TelegramAgentReply";
import { TelegramController } from "@/modules/telegram/TelegramController";
import { TelegramService } from "@/modules/telegram/TelegramService";
import { TELEGRAM_FUNCTIONS, TELEGRAM_SENDER } from "@/modules/telegram/telegram.tokens";
import type { TelegramSender } from "@/modules/telegram/telegram.types";
import type { IdentitiesPort } from "@/modules/identity";

@Module({
  imports: [AgentModule, IdentityModule, ConversationsModule, UsageModule, InngestModule],
  controllers: [TelegramController],
  providers: [
    TelegramService,
    TelegramAgentReply,
    {
      provide: TELEGRAM_SENDER,
      inject: [API_ENV],
      useFactory: (env: ApiEnv): TelegramSender | null => (env.TELEGRAM_BOT_TOKEN ? new GrammyTelegramSender(env.TELEGRAM_BOT_TOKEN) : null),
    },
    {
      provide: TELEGRAM_FUNCTIONS,
      inject: [INNGEST_CLIENT, IDENTITIES_REPOSITORY, ConversationsService, TelegramAgentReply, TELEGRAM_SENDER],
      useFactory: (
        client: InngestClient,
        identities: IdentitiesPort,
        conversations: ConversationsService,
        replier: TelegramAgentReply,
        sender: TelegramSender | null,
      ) => (sender ? [createMessageReceived(client, { identities, conversations, replier, sender })] : []),
    },
  ],
  exports: [TELEGRAM_FUNCTIONS],
})
export class TelegramModule {}
