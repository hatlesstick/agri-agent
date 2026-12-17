import { currentLocalHour, localMinuteLabel, todayIn } from "@agri/shared";
import { isWeatherError, type Forecast } from "@/modules/weather";
import { assessSprayDay, type RejectionReason, type SprayAssessment } from "@/modules/spray-rules";
import { ALERT_COPY, type AlertCopy } from "@/modules/alerts/domain/alert-copy";
import type { AlertFieldInput, BuildMorningAlertInput, BuiltMorningAlert } from "@/modules/alerts/alerts.types";

export const TELEGRAM_MESSAGE_LIMIT = 4096;

function topReason(rejected: SprayAssessment["rejectedReasons"]): RejectionReason | null {
  const entries = Object.entries(rejected) as Array<[RejectionReason, number]>;
  if (entries.length === 0) return null;
  return entries.sort((left, right) => right[1] - left[1])[0][0];
}

function clock(time: string): string {
  return time.slice(11, 16);
}

function fieldLines(field: AlertFieldInput, copy: AlertCopy, userTimezone: string, now: Date): { lines: string[]; fetchedAt: string | null } {
  if (isWeatherError(field.forecast)) return { lines: [`${field.name}: ${copy.unavailable}`], fetchedAt: null };
  const forecast: Forecast = field.forecast;
  const date = todayIn(forecast.timezone, now);
  const assessment = assessSprayDay({ hourly: forecast.hourly, date, options: { notBefore: currentLocalHour(forecast.timezone, now) } });
  const zoneNote = forecast.timezone === userTimezone ? "" : ` [${copy.zone(forecast.timezone)}]`;
  const verdict = assessment.bestWindow
    ? copy.window(clock(assessment.bestWindow.from), clock(assessment.bestWindow.to), assessment.bestWindow.hours)
    : copy.noWindow(copyReason(copy, topReason(assessment.rejectedReasons)));
  return { lines: [`${field.name}${zoneNote}: ${verdict}`], fetchedAt: forecast.fetchedAt };
}

function copyReason(copy: AlertCopy, reason: RejectionReason | null): string {
  return reason ? copy.reasons[reason] : copy.noReason;
}

function footer(copy: AlertCopy, fetchedAt: string | null, userTimezone: string, omitted: number): string[] {
  const lines: string[] = [];
  if (omitted > 0) lines.push(copy.omitted(omitted));
  if (fetchedAt) lines.push(copy.source(localMinuteLabel(userTimezone, new Date(fetchedAt)).slice(11, 16), userTimezone));
  return lines;
}

export function buildMorningAlert({ locale, now, userTimezone, fields }: BuildMorningAlertInput): BuiltMorningAlert | null {
  if (fields.length === 0) return null;
  const copy = ALERT_COPY[locale];
  const perField = fields.map((field) => fieldLines(field, copy, userTimezone, now));
  const fetched = perField.map((entry) => entry.fetchedAt).filter((value): value is string => value !== null).sort();
  const oldest = fetched[0] ?? null;
  const title = copy.title(todayIn(userTimezone, now));

  for (let shown = fields.length; shown >= 0; shown -= 1) {
    const omitted = fields.length - shown;
    const body = perField.slice(0, shown).flatMap((entry) => entry.lines);
    const text = [title, ...body, ...footer(copy, oldest, userTimezone, omitted)].join("\n");
    if (text.length <= TELEGRAM_MESSAGE_LIMIT) return { text, omittedFields: omitted };
  }
  return { text: [title, ...footer(copy, oldest, userTimezone, fields.length)].join("\n"), omittedFields: fields.length };
}
