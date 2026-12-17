import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { users } from "@/database/schema/users";

export const alertSettings = pgTable(
  "alert_settings",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    enabled: boolean("enabled").notNull().default(false),
    sendAt: text("send_at").notNull(),
    timezone: text("timezone").notNull(),
    quietFrom: text("quiet_from"),
    quietTo: text("quiet_to"),
    channels: text("channels").array().notNull(),
    locale: text("locale").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("alert_settings_send_at_format", sql`${table.sendAt} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
    check("alert_settings_locale", sql`${table.locale} in ('uk', 'en')`),
    check("alert_settings_quiet_pair", sql`(${table.quietFrom} is null) = (${table.quietTo} is null)`),
  ],
);
