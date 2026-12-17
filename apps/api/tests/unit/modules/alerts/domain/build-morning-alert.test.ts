import { describe, expect, it } from "vitest";
import { buildMorningAlert, TELEGRAM_MESSAGE_LIMIT } from "@/modules/alerts";
import { assessSprayDay, type SprayAssessment } from "@/modules/spray-rules";
import type { Forecast, HourlyPoint } from "@/modules/weather";

const NOW = new Date("2026-12-17T05:00:00Z");
const FETCHED = "2026-12-17T05:12:00.000Z";

function day(date: string, values: Partial<Omit<HourlyPoint, "time">>): HourlyPoint[] {
  return Array.from({ length: 24 }, (_, hour) => ({
    time: `${date}T${String(hour).padStart(2, "0")}:00`,
    temperature: 15,
    windSpeed: 2.5,
    windGusts: 4,
    precipitation: 0,
    precipitationProbability: 0,
    humidity: 60,
    ...values,
  }));
}

function forecast(overrides: Partial<Forecast> = {}, values: Partial<Omit<HourlyPoint, "time">> = {}): Forecast {
  return {
    city: "Lyon",
    country: "France",
    region: null,
    latitude: 45.7,
    longitude: 4.8,
    timezone: "Europe/Paris",
    fetchedAt: FETCHED,
    hourly: day("2026-12-17", values),
    ...overrides,
  };
}

function expectedAssessment(item: Forecast): SprayAssessment {
  return assessSprayDay({ hourly: item.hourly, date: "2026-12-17", options: { notBefore: "2026-12-17T06:00" } });
}

function clock(time: string): string {
  return time.slice(11, 16);
}

describe("buildMorningAlert", () => {
  it("returns null when there are no fields", () => {
    expect(buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Kyiv", fields: [] })).toBeNull();
  });

  it("shows the window that assessSprayDay computed for the field, in the field's time", () => {
    const item = forecast();
    const assessment = expectedAssessment(item);
    const alert = buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Paris", fields: [{ name: "Пшениця 12", forecast: item }] });

    expect(alert?.text).toContain("Вікно обприскування на 2026-12-17");
    if (assessment.bestWindow) {
      expect(alert?.text).toContain(`Пшениця 12: ${clock(assessment.bestWindow.from)}–${clock(assessment.bestWindow.to)} (${assessment.bestWindow.hours} год)`);
    } else {
      expect(alert?.text).toContain("Пшениця 12: вікна немає");
    }
    expect(alert?.omittedFields).toBe(0);
  });

  it("names the main rejection reason when there is no window", () => {
    const windy = forecast({}, { windSpeed: 9 });
    const alert = buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Paris", fields: [{ name: "Поле А", forecast: windy }] });

    expect(alert?.text).toContain("Поле А: вікна немає: занадто сильний вітер");
  });

  it("uses English labels for the en locale", () => {
    const windy = forecast({}, { windSpeed: 9 });
    const alert = buildMorningAlert({ locale: "en", now: NOW, userTimezone: "Europe/Paris", fields: [{ name: "Field A", forecast: windy }] });

    expect(alert?.text).toContain("Spray window for 2026-12-17");
    expect(alert?.text).toContain("Field A: no window: wind too high");
    expect(alert?.text).toContain("Source: Open-Meteo, forecast fetched at 06:12 (Europe/Paris)");
  });

  it("keeps the other fields when one forecast is unavailable", () => {
    const good = forecast();
    const alert = buildMorningAlert({
      locale: "uk",
      now: NOW,
      userTimezone: "Europe/Paris",
      fields: [
        { name: "Поле А", forecast: { error: "weather_unavailable" } },
        { name: "Поле Б", forecast: good },
      ],
    });

    expect(alert?.text).toContain("Поле А: прогноз недоступний, спробуйте пізніше");
    expect(alert?.text).toContain("Поле Б:");
  });

  it("marks the field's time zone when it differs from the user's", () => {
    const berlin = forecast({ timezone: "Europe/Berlin" });
    const alert = buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Kyiv", fields: [{ name: "Поле Берлін", forecast: berlin }] });

    expect(alert?.text).toContain("Поле Берлін [час поля: Europe/Berlin]:");
  });

  it("states when the forecast was fetched, in the user's time zone", () => {
    const alert = buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Kyiv", fields: [{ name: "Поле А", forecast: forecast() }] });

    expect(alert?.text).toContain("Джерело: Open-Meteo, прогноз отримано о 07:12 (Europe/Kyiv)");
  });

  it("stays under the Telegram limit and counts the fields it left out", () => {
    const long = "Поле з дуже довгою назвою " + "x".repeat(60);
    const fields = Array.from({ length: 200 }, (_, index) => ({ name: `${long} ${index}`, forecast: forecast() }));
    const alert = buildMorningAlert({ locale: "uk", now: NOW, userTimezone: "Europe/Paris", fields });

    expect(alert?.text.length).toBeLessThanOrEqual(TELEGRAM_MESSAGE_LIMIT);
    expect(alert?.omittedFields).toBeGreaterThan(0);
    expect(alert?.text).toContain(`Ще полів, що не вмістились у повідомлення: ${alert?.omittedFields}`);
  });
});
