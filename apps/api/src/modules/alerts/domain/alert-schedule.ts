import type { AlertSettings } from "@agri/shared/contracts";
import { isInQuietHours } from "@/modules/alerts/domain/alert-time";

export const ALERT_WINDOW_MINUTES = 120;

export type LocalMoment = { date: string; time: string };

export type ScheduleInput = Pick<AlertSettings, "enabled" | "sendAt" | "timezone" | "quietFrom" | "quietTo">;

export function localMoment(now: Date, timezone: string): LocalMoment {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((entry) => entry.type === type)?.value ?? "";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, time: `${part("hour")}:${part("minute")}` };
}

function minutesOf(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function dueLocalDate(settings: ScheduleInput, now: Date): string | null {
  if (!settings.enabled) return null;
  const local = localMoment(now, settings.timezone);
  const elapsed = minutesOf(local.time) - minutesOf(settings.sendAt);
  if (elapsed < 0 || elapsed >= ALERT_WINDOW_MINUTES) return null;
  if (isInQuietHours(local.time, settings.quietFrom, settings.quietTo)) return null;
  return local.date;
}

export function isDue(settings: ScheduleInput, now: Date): boolean {
  return dueLocalDate(settings, now) !== null;
}
