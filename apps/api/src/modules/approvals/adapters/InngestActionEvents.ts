import { Inject, Injectable } from "@nestjs/common";
import { ACTION_CREATED, ACTION_DECIDED, INNGEST_CLIENT, type InngestClient } from "@/common/inngest";
import type { ActionEventsPort } from "@/modules/approvals/approvals.types";

@Injectable()
export class InngestActionEvents implements ActionEventsPort {
  constructor(@Inject(INNGEST_CLIENT) private readonly client: InngestClient) {}

  async created(action: { id: string; userId: string; expiresAt: Date }): Promise<void> {
    await this.client.send({
      id: `action-created-${action.id}`,
      name: ACTION_CREATED,
      data: { userId: action.userId, actionId: action.id, expiresAt: action.expiresAt.toISOString() },
    });
  }

  async decided(action: { id: string; userId: string }): Promise<void> {
    await this.client.send({
      id: `action-decided-${action.id}`,
      name: ACTION_DECIDED,
      data: { userId: action.userId, actionId: action.id },
    });
  }
}
