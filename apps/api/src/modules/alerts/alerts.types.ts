import type { WeatherResult } from "@/modules/weather";

export type AlertLocale = "uk" | "en";

export type AlertFieldInput = { name: string; forecast: WeatherResult };

export type BuildMorningAlertInput = {
  locale: AlertLocale;
  now: Date;
  userTimezone: string;
  fields: AlertFieldInput[];
};

export type BuiltMorningAlert = { text: string; omittedFields: number };

export type AlertChannel = "web" | "telegram";

export type AlertRowStatus = "pending" | "sending" | "sent" | "failed" | "unknown" | "skipped";

export type SendResult =
  | { outcome: "sent" }
  | { outcome: "failed"; reason: "blocked" | "rejected" | "no_recipient" }
  | { outcome: "retry"; retryAfterSeconds: number }
  | { outcome: "uncertain" };

export type AlertChannelSender = {
  send(input: { userId: string; channel: AlertChannel; text: string }): Promise<SendResult>;
};

export type AlertChannelSenders = Partial<Record<AlertChannel, AlertChannelSender>>;
