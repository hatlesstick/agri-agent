import { describe, expect, it, afterAll } from "vitest";
import { buildMorningAlert } from "@/modules/alerts";
import { sprayWindow } from "@/modules/agent";
import type { Forecast, HourlyPoint, WeatherPort } from "@/modules/weather";
import { printEvalReport, recordEval } from "@tests/evals/support/report";

const SUITE = "morning alert evals (deterministic, no model)";
const NOW = new Date("2026-12-17T05:00:00Z");
const DATE = "2026-12-17";

type Scenario = { name: string; values: (hour: number) => Partial<Omit<HourlyPoint, "time">> };

const SCENARIOS: Scenario[] = [
  { name: "calm day", values: () => ({}) },
  { name: "windy day", values: () => ({ windSpeed: 9, windGusts: 14 }) },
  { name: "cold day", values: () => ({ temperature: 2 }) },
  { name: "rain until noon", values: (hour) => ({ precipitation: hour < 12 ? 1.5 : 0 }) },
  { name: "wind only in the morning", values: (hour) => ({ windSpeed: hour < 10 ? 9 : 2.5 }) },
];

function forecastFor(values: Scenario["values"]): Forecast {
  const hourly: HourlyPoint[] = Array.from({ length: 24 }, (_, hour) => ({
    time: `${DATE}T${String(hour).padStart(2, "0")}:00`,
    temperature: 15,
    windSpeed: 2.5,
    windGusts: 4,
    precipitation: 0,
    precipitationProbability: 0,
    humidity: 60,
    ...values(hour),
  }));
  return { city: "Lyon", country: "France", region: null, latitude: 45.7, longitude: 4.8, timezone: "Europe/Paris", fetchedAt: "2026-12-17T05:12:00.000Z", hourly };
}

function fakeWeather(forecast: Forecast): WeatherPort {
  return { getForecast: async () => forecast, getForecastAt: async () => forecast };
}

function clockTimes(text: string): string[] {
  return [...text.matchAll(/\b\d{2}:\d{2}\b/g)].map((match) => match[0]);
}

afterAll(() => printEvalReport(SUITE));

describe(SUITE, () => {
  for (const scenario of SCENARIOS) {
    for (const locale of ["uk", "en"] as const) {
      it(`${scenario.name} (${locale}): alert agrees with sprayWindow and quotes only its times`, async () => {
        const forecast = forecastFor(scenario.values);
        const outcome = await sprayWindow({ city: "Lyon", date: DATE }, { weather: fakeWeather(forecast), now: NOW });
        if ("error" in outcome) throw new Error(`sprayWindow failed: ${outcome.error}`);

        const alert = buildMorningAlert({ locale, now: NOW, userTimezone: "Europe/Paris", fields: [{ name: "Lyon", forecast }] });
        const text = alert?.text ?? "";
        const toolTimes = JSON.stringify(outcome).match(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)?.map((value) => value.slice(11)) ?? [];

        const agrees = outcome.canSpray
          ? outcome.bestWindow !== null && text.includes(`${outcome.bestWindow.from.slice(11, 16)}–${outcome.bestWindow.to.slice(11, 16)}`)
          : text.includes(locale === "uk" ? "вікна немає" : "no window");
        const sourceTime = "06:12";
        const quotesOnlyToolTimes = clockTimes(text).every((time) => toolTimes.includes(time) || time === sourceTime);
        const passed = agrees && quotesOnlyToolTimes;

        recordEval({
          suite: SUITE,
          case: `${scenario.name} (${locale})`,
          model: "none",
          passed: passed ? 1 : 0,
          runs: 1,
          failures: passed ? "" : `agrees=${agrees} onlyToolTimes=${quotesOnlyToolTimes}`,
        });
        expect(agrees).toBe(true);
        expect(quotesOnlyToolTimes).toBe(true);
      });
    }
  }

  it("an unavailable forecast gets its own line and no invented window", async () => {
    const alert = buildMorningAlert({ locale: "en", now: NOW, userTimezone: "Europe/Paris", fields: [{ name: "Lyon", forecast: { error: "weather_unavailable" } }] });
    const passed = alert?.text.includes("Lyon: forecast unavailable, try later") === true && !/\d{2}:\d{2}/.test(alert?.text ?? "");
    recordEval({ suite: SUITE, case: "forecast unavailable (en)", model: "none", passed: passed ? 1 : 0, runs: 1, failures: passed ? "" : alert?.text ?? "" });
    expect(passed).toBe(true);
  });
});
