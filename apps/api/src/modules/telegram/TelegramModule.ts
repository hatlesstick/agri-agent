import { Module } from "@nestjs/common";
import { API_ENV, type ApiEnv } from "@/config";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { AgentModule } from "@/modules/agent";
import { ApprovalsModule, PendingActionsService, fieldExecutors, type ActionExecutor } from "@/modules/approvals";
import { ConversationsModule, ConversationsService } from "@/modules/conversations";
import { FIELDS_REPOSITORY, FieldsModule, type FieldsRepository } from "@/modules/fields";
import { IDENTITIES_REPOSITORY, IdentityLinkService, IdentityModule, type IdentitiesPort as IdentitiesPortType } from "@/modules/identity";
import { TelegramAlertSender } from "@/modules/telegram/adapters/TelegramAlertSender";
import { UsageModule } from "@/modules/usage";
import { GrammyTelegramSender } from "@/modules/telegram/adapters/GrammyTelegramSender";
import { createCallbackReceived } from "@/modules/telegram/functions/callback-received";
import { createMessageReceived } from "@/modules/telegram/functions/message-received";
import { TelegramAgentReply } from "@/modules/telegram/TelegramAgentReply";
import { TelegramController } from "@/modules/telegram/TelegramController";
import { TelegramService } from "@/modules/telegram/TelegramService";
import { TELEGRAM_ALERT_SENDER, TELEGRAM_FUNCTIONS, TELEGRAM_SENDER } from "@/modules/telegram/telegram.tokens";
import type { TelegramSender } from "@/modules/telegram/telegram.types";
import type { IdentitiesPort } from "@/modules/identity";

@Module({
  imports: [AgentModule, IdentityModule, ConversationsModule, UsageModule, InngestModule, ApprovalsModule, FieldsModule],
  controllers: [TelegramController],
  providers: [
    TelegramService,
    TelegramAgentReply,
    {
      provide: TELEGRAM_ALERT_SENDER,
      inject: [TELEGRAM_SENDER, IDENTITIES_REPOSITORY],
      useFactory: (sender: TelegramSender | null, identities: IdentitiesPortType) => (sender ? new TelegramAlertSender(sender, identities) : null),
    },
    {
      provide: TELEGRAM_SENDER,
      inject: [API_ENV],
      useFactory: (env: ApiEnv): TelegramSender | null => (env.TELEGRAM_BOT_TOKEN ? new GrammyTelegramSender(env.TELEGRAM_BOT_TOKEN) : null),
    },
    {
      provide: TELEGRAM_FUNCTIONS,
      inject: [INNGEST_CLIENT, IDENTITIES_REPOSITORY, ConversationsService, TelegramAgentReply, TELEGRAM_SENDER, PendingActionsService, FIELDS_REPOSITORY, IdentityLinkService],
      useFactory: (
        client: InngestClient,
        identities: IdentitiesPort,
        conversations: ConversationsService,
        replier: TelegramAgentReply,
        sender: TelegramSender | null,
        actions: PendingActionsService,
        fields: FieldsRepository,
        links: IdentityLinkService,
      ) => {
        if (!sender) return [];
        const executors: Record<string, ActionExecutor> = fieldExecutors(fields);
        return [
          createMessageReceived(client, { identities, conversations, replier, linker: links, actions, sender }),
          createCallbackReceived(client, { identities, decider: actions, executors, sender }),
        ];
      },
    },
  ],
  exports: [TELEGRAM_FUNCTIONS, TELEGRAM_ALERT_SENDER],
})
export class TelegramModule {}
