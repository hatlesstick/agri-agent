import { Inject, Injectable } from "@nestjs/common";
import { and, eq, lte } from "drizzle-orm";
import { DATABASE, type DatabaseHandle } from "@/database";
import { auditLog, pendingActions } from "@/database/schema";

@Injectable()
export class PendingActionsSystemRepository {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async expireDue(now: Date): Promise<number> {
    return this.database.get().transaction(async (tx) => {
      const rows = await tx
        .update(pendingActions)
        .set({ status: "expired", updatedAt: now })
        .where(and(eq(pendingActions.status, "awaiting_confirmation"), lte(pendingActions.expiresAt, now)))
        .returning({ id: pendingActions.id, userId: pendingActions.userId, type: pendingActions.type });
      if (rows.length > 0) {
        await tx.insert(auditLog).values(
          rows.map((row) => ({ userId: row.userId, actor: "system" as const, action: "action.expired", payload: { type: row.type }, pendingActionId: row.id })),
        );
      }
      return rows.length;
    });
  }
}
