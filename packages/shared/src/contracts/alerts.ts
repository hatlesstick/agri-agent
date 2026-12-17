import { z } from "zod";

export const ALERT_CHANNELS = ["web", "telegram"] as const;
export const ALERT_LOCALES = ["uk", "en"] as const;

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const morningSendAt = z.string().regex(/^(0[4-9]|1[01]):(00|15|30|45)$/, "send_at must be 04:00-11:45 in 15-minute steps");

export const alertSettingsSchema = z
  .object({
    enabled: z.boolean(),
    sendAt: morningSendAt,
    timezone: z.string().min(1).max(64),
    quietFrom: clockTime.nullable(),
    quietTo: clockTime.nullable(),
    channels: z
      .array(z.enum(ALERT_CHANNELS))
      .min(1)
      .max(ALERT_CHANNELS.length)
      .refine((channels) => new Set(channels).size === channels.length, "channels must be unique"),
    locale: z.enum(ALERT_LOCALES),
  })
  .refine((value) => (value.quietFrom === null) === (value.quietTo === null), "quiet hours need both from and to, or neither");

export type AlertSettings = z.infer<typeof alertSettingsSchema>;
export type AlertChannel = (typeof ALERT_CHANNELS)[number];
export type AlertLocale = (typeof ALERT_LOCALES)[number];

export const ALERT_LIST_LIMIT = 30;

const localDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const alertItemSchema = z
  .object({
    id: z.uuid(),
    localDate: localDateSchema,
    channel: z.enum(ALERT_CHANNELS),
    content: z.string(),
    sentAt: z.iso.datetime(),
    readAt: z.iso.datetime().nullable(),
  })
  .strict();

export const alertListSchema = z
  .object({
    alerts: z.array(alertItemSchema).max(ALERT_LIST_LIMIT),
    unread: z.number().int().nonnegative(),
  })
  .strict();

export type AlertItem = z.infer<typeof alertItemSchema>;
export type AlertList = z.infer<typeof alertListSchema>;
