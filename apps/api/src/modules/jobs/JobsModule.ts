import { Inject, Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { serve } from "inngest/express";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { AgentModule, resumeSprayAction, SPRAY_CHECKPOINTER, type SprayCheckpointer } from "@/modules/agent";
import { ALERT_FUNCTIONS, AlertsModule } from "@/modules/alerts";
import { ApprovalsModule, PendingActionsService } from "@/modules/approvals";
import { RagIndexingService, RagModule } from "@/modules/rag";
import { createReindexDocs } from "@/modules/jobs/functions/reindex-docs";
import { createActionLifecycle } from "@/modules/jobs/functions/action-lifecycle";
import { createActionResume } from "@/modules/jobs/functions/action-resume";
import { createSweepExpired } from "@/modules/jobs/functions/sweep-expired";
import { TELEGRAM_FUNCTIONS, TelegramModule } from "@/modules/telegram";

@Module({ imports: [AgentModule, ApprovalsModule, AlertsModule, InngestModule, RagModule, TelegramModule] })
export class JobsModule implements NestModule {
  private readonly functions;

  constructor(
    @Inject(INNGEST_CLIENT) private readonly client: InngestClient,
    @Inject(PendingActionsService) actions: PendingActionsService,
    @Inject(SPRAY_CHECKPOINTER) checkpointer: SprayCheckpointer,
    @Inject(RagIndexingService) indexer: RagIndexingService,
    @Inject(TELEGRAM_FUNCTIONS) telegramFunctions: unknown[],
    @Inject(ALERT_FUNCTIONS) alertFunctions: unknown[],
  ) {
    const resume = (input: Parameters<typeof resumeSprayAction>[0] extends infer I ? Omit<I & object, "checkpointer"> : never) => resumeSprayAction({ checkpointer, ...input });
    this.functions = [createActionLifecycle(client, { actions }), createActionResume(client, { actions, resume }), createSweepExpired(client, { actions }), createReindexDocs(client, { indexer }), ...(telegramFunctions as never[]), ...(alertFunctions as never[])];
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(serve({ client: this.client, functions: this.functions })).forRoutes("inngest");
  }
}
