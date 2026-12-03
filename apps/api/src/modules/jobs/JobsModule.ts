import { Inject, Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { serve } from "inngest/express";
import { INNGEST_CLIENT, InngestModule, type InngestClient } from "@/common/inngest";
import { ApprovalsModule, PendingActionsService } from "@/modules/approvals";
import { createActionLifecycle } from "@/modules/jobs/functions/action-lifecycle";
import { createSweepExpired } from "@/modules/jobs/functions/sweep-expired";

@Module({ imports: [ApprovalsModule, InngestModule] })
export class JobsModule implements NestModule {
  private readonly functions;

  constructor(
    @Inject(INNGEST_CLIENT) private readonly client: InngestClient,
    @Inject(PendingActionsService) actions: PendingActionsService,
  ) {
    this.functions = [createActionLifecycle(client, { actions }), createSweepExpired(client, { actions })];
  }

  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(serve({ client: this.client, functions: this.functions })).forRoutes("inngest");
  }
}
