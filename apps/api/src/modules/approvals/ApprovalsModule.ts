import { Module } from "@nestjs/common";
import { InngestModule } from "@/common/inngest";
import { IdentityModule } from "@/modules/identity";
import { FieldsModule } from "@/modules/fields";
import { ApprovalsController } from "@/modules/approvals/ApprovalsController";
import { PendingActionsService } from "@/modules/approvals/PendingActionsService";
import { ACTION_EVENTS } from "@/modules/approvals/approvals.tokens";
import { InngestActionEvents } from "@/modules/approvals/adapters/InngestActionEvents";
import { PendingActionsRepository } from "@/modules/approvals/repositories/PendingActionsRepository";
import { PendingActionsSystemRepository } from "@/modules/approvals/repositories/PendingActionsSystemRepository";

@Module({
  imports: [FieldsModule, IdentityModule, InngestModule],
  controllers: [ApprovalsController],
  providers: [
    PendingActionsRepository,
    PendingActionsSystemRepository,
    InngestActionEvents,
    { provide: ACTION_EVENTS, useExisting: InngestActionEvents },
    PendingActionsService,
  ],
  exports: [PendingActionsService],
})
export class ApprovalsModule {}
