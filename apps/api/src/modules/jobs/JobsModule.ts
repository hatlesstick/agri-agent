import { Inject, Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { serve } from "inngest/express";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { ApprovalsModule, PendingActionsService } from "@/modules/approvals";
import { RagIndexingService, RagModule } from "@/modules/rag";
import { createReindexDocs } from "@/modules/jobs/functions/reindex-docs";
import { createActionLifecycle } from "@/modules/jobs/functions/action-lifecycle";
import { createSweepExpired } from "@/modules/jobs/functions/sweep-expired";
import { TELEGRAM_FUNCTIONS, TelegramModule } from "@/modules/telegram";

@Module({ imports: [ApprovalsModule, InngestModule, RagModule, TelegramModule] })
export class JobsModule implements NestModule {
  private readonly functions;

  constructor(
    @Inject(INNGEST_CLIENT) private readonly client: InngestClient,
    @Inject(PendingActionsService) actions: PendingActionsService,
    @Inject(RagIndexingService) indexer: RagIndexingService,
    @Inject(TELEGRAM_FUNCTIONS) telegramFunctions: unknown[],
  ) {
    this.functions = [createActionLifecycle(client, { actions }), createSweepExpired(client, { actions }), createReindexDocs(client, { indexer }), ...(telegramFunctions as never[])];
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(serve({ client: this.client, functions: this.functions })).forRoutes("inngest");
  }
}
