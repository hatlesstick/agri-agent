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
