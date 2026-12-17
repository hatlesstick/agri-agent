import { Inject, Injectable } from "@nestjs/common";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { DATABASE, type DatabaseHandle } from "@/database";
import { alertSettings, alerts, conversations, fields, identities, linkCodes, pendingActions, auditLog, usageDaily } from "@/database/schema";

export type RedeemOutcome = "linked" | "same_user" | "invalid" | "not_mergeable";

@Injectable()
export class LinkRepository {
  constructor(@Inject(DATABASE) private readonly database: DatabaseHandle) {}

  async issue(userId: string, codeHash: string, expiresAt: Date, now: Date): Promise<void> {
    await this.database.get().transaction(async (tx) => {
      await tx.delete(linkCodes).where(and(eq(linkCodes.userId, userId), isNull(linkCodes.usedAt)));
      await tx.insert(linkCodes).values({ userId, codeHash, expiresAt, createdAt: now });
    });
  }

  redeem(codeHash: string, fromUserId: string, now: Date): Promise<RedeemOutcome> {
    return this.database.get().transaction(async (tx) => {
      const [code] = await tx
        .select({ id: linkCodes.id, userId: linkCodes.userId })
        .from(linkCodes)
        .where(and(eq(linkCodes.codeHash, codeHash), isNull(linkCodes.usedAt), gt(linkCodes.expiresAt, now)))
        .limit(1);
      if (!code) return "invalid";
      if (code.userId !== fromUserId) {
        const [other] = await tx
          .select({ id: identities.id })
          .from(identities)
          .where(and(eq(identities.userId, fromUserId), ne(identities.provider, "telegram")))
          .limit(1);
        if (other) return "not_mergeable";
      }
      const claimed = await tx
        .update(linkCodes)
        .set({ usedAt: now })
        .where(and(eq(linkCodes.id, code.id), isNull(linkCodes.usedAt)))
        .returning({ id: linkCodes.id });
      if (claimed.length === 0) return "invalid";
      const toUserId = code.userId;
      if (toUserId === fromUserId) return "same_user";
      await mergeUser(tx, fromUserId, toUserId, now);
      return "linked";
    });
  }
}

type Tx = Parameters<Parameters<ReturnType<DatabaseHandle["get"]>["transaction"]>[0]>[0];

async function mergeUser(tx: Tx, from: string, to: string, now: Date): Promise<void> {
  await tx
    .update(fields)
    .set({ name: sql`${fields.name} || ' (Telegram)'`, updatedAt: now })
    .where(and(eq(fields.userId, from), sql`lower(btrim(${fields.name})) in (select lower(btrim(name)) from fields where user_id = ${to})`));
  await tx.update(fields).set({ userId: to, updatedAt: now }).where(eq(fields.userId, from));
  await tx.update(conversations).set({ userId: to }).where(eq(conversations.userId, from));
  await tx.update(pendingActions).set({ userId: to }).where(eq(pendingActions.userId, from));
  await tx.update(auditLog).set({ userId: to }).where(eq(auditLog.userId, from));
  await tx.execute(sql`insert into usage_daily (user_id, date, input_tokens, output_tokens, cost_usd)
    select ${to}, date, input_tokens, output_tokens, cost_usd from usage_daily where user_id = ${from}
    on conflict (user_id, date) do update set
      input_tokens = usage_daily.input_tokens + excluded.input_tokens,
      output_tokens = usage_daily.output_tokens + excluded.output_tokens,
      cost_usd = usage_daily.cost_usd + excluded.cost_usd`);
  await tx.delete(usageDaily).where(eq(usageDaily.userId, from));
  await tx.execute(sql`insert into alert_settings (user_id, enabled, send_at, timezone, quiet_from, quiet_to, channels, locale, created_at, updated_at)
    select ${to}, enabled, send_at, timezone, quiet_from, quiet_to, channels, locale, created_at, updated_at from alert_settings where user_id = ${from}
    on conflict (user_id) do nothing`);
  await tx.delete(alertSettings).where(eq(alertSettings.userId, from));
  await tx.execute(sql`insert into alerts (id, user_id, local_date, channel, status, content, sent_at, read_at, created_at, updated_at)
    select gen_random_uuid(), ${to}, local_date, channel, status, content, sent_at, read_at, created_at, updated_at from alerts where user_id = ${from}
    on conflict (user_id, local_date, channel) do nothing`);
  await tx.delete(alerts).where(eq(alerts.userId, from));
  await tx.update(identities).set({ userId: to }).where(and(eq(identities.userId, from), eq(identities.provider, "telegram")));
  await tx.delete(linkCodes).where(eq(linkCodes.userId, from));
}
