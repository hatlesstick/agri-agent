import type { AlertSettings } from "@agri/shared/contracts";

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  enabled: false,
  sendAt: "07:00",
  timezone: "Europe/Kyiv",
  quietFrom: null,
  quietTo: null,
  channels: ["web"],
  locale: "uk",
};

export function isValidTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

function minutesOf(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function isInQuietHours(time: string, from: string | null, to: string | null): boolean {
  if (from === null || to === null) return false;
  const now = minutesOf(time);
  const start = minutesOf(from);
  const end = minutesOf(to);
  if (start === end) return false;
  if (start < end) return now >= start && now < end;
  return now >= start || now < end;
}
