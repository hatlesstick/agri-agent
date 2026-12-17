import { sql } from "drizzle-orm";
import { check, date, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { users } from "@/database/schema/users";

export const alerts = pgTable(
  "alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    localDate: date("local_date", { mode: "string" }).notNull(),
    channel: text("channel").notNull(),
    status: text("status").notNull(),
    content: text("content"),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("alerts_user_date_channel_unique").on(table.userId, table.localDate, table.channel),
    check("alerts_channel", sql`${table.channel} in ('web', 'telegram')`),
    check("alerts_status", sql`${table.status} in ('pending', 'sending', 'sent', 'failed', 'unknown', 'skipped')`),
  ],
);
