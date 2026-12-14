import { Inject, Injectable, Logger } from "@nestjs/common";
import type { ActionEventsPort, DecideInput, DecideResult, PendingActionRecord, ProposeInput } from "@/modules/approvals/approvals.types";
import { ACTION_EVENTS } from "@/modules/approvals/approvals.tokens";
import { PendingActionsRepository } from "@/modules/approvals/repositories/PendingActionsRepository";
import { PendingActionsSystemRepository } from "@/modules/approvals/repositories/PendingActionsSystemRepository";

@Injectable()
export class PendingActionsService {
  private readonly logger = new Logger(PendingActionsService.name);

  constructor(
    @Inject(PendingActionsRepository) private readonly repository: PendingActionsRepository,
    @Inject(PendingActionsSystemRepository) private readonly systemRepository: PendingActionsSystemRepository,
    @Inject(ACTION_EVENTS) private readonly events: ActionEventsPort,
  ) {}

  async propose({ userId, ...input }: ProposeInput): Promise<PendingActionRecord> {
    const record = await this.repository.propose(userId, input);
    await this.notify("created", () => this.events.created({ id: record.id, userId, expiresAt: record.expiresAt }), record.id);
    return record;
  }

  get(userId: string, actionId: string): Promise<PendingActionRecord | null> {
    return this.repository.find(userId, actionId);
  }

  listAwaitingSince(userId: string, since: Date, now: Date): Promise<PendingActionRecord[]> {
    return this.repository.listAwaitingSince(userId, since, now);
  }

  expireIfAwaiting(userId: string, actionId: string, now: Date): Promise<boolean> {
    return this.repository.expireIfAwaiting(userId, actionId, now);
  }

  expireDue(now: Date): Promise<number> {
    return this.systemRepository.expireDue(now);
  }

  async decide({ userId, actionId, decision, now, executors }: DecideInput): Promise<DecideResult> {
    const claimed = await this.repository.claim(userId, actionId, decision, now);
    if (!claimed) return this.explainNoClaim(userId, actionId);
    await this.notify("decided", () => this.events.decided({ id: actionId, userId }), actionId);

    if (decision === "rejected") {
      await this.repository.audit(userId, actionId, "action.rejected", { type: claimed.type });
      return { ok: true, action: claimed };
    }

    const executor = executors[claimed.type];
    try {
      if (!executor) throw new Error(`no executor for ${claimed.type}`);
      await executor(claimed);
    } catch {
      await this.repository.setStatus(userId, actionId, "failed", now);
      await this.repository.audit(userId, actionId, "action.failed", { type: claimed.type });
      return { ok: false, reason: "execution_failed" };
    }

    await this.repository.setStatus(userId, actionId, "executed", now);
    await this.repository.audit(userId, actionId, "action.executed", { type: claimed.type });
    return { ok: true, action: { ...claimed, status: "executed" } };
  }

  private async notify(kind: string, send: () => Promise<void>, actionId: string): Promise<void> {
    try {
      await send();
    } catch (error) {
      this.logger.warn({ actionId, kind, error: String(error) }, "approvals: action event not sent; the sweep will still expire it");
    }
  }

  private async explainNoClaim(userId: string, actionId: string): Promise<DecideResult> {
    const current = await this.repository.find(userId, actionId);
    if (!current) return { ok: false, reason: "not_found" };
    if (current.status === "awaiting_confirmation") return { ok: false, reason: "expired" };
    return { ok: false, reason: "not_awaiting" };
  }
}
