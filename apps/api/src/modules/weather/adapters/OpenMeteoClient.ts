import { loadApiEnv, type ApiEnv } from "@/config";
import { currentLocalHour } from "@agri/shared";
import {
  forecastResponseSchema,
  geocodingResponseSchema,
  HOURLY_VARIABLES,
} from "@/modules/weather/adapters/open-meteo.schemas";
import type { Forecast, GeoLocation, HourlyPoint } from "@/modules/weather/weather.types";

const REQUEST_TIMEOUT_MS = 8000;
const FORECAST_DAYS = 3;

export class OpenMeteoError extends Error {}

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) {
    throw new OpenMeteoError(`Open-Meteo responded with ${response.status}`);
  }
  return response.json();
}

export type OpenMeteoUrls = { geocodingUrl: string; forecastUrl: string };

export function openMeteoUrls(env: Pick<ApiEnv, "OPEN_METEO_GEOCODING_URL" | "OPEN_METEO_FORECAST_URL">): OpenMeteoUrls {
  return { geocodingUrl: env.OPEN_METEO_GEOCODING_URL, forecastUrl: env.OPEN_METEO_FORECAST_URL };
}

export class OpenMeteoClient {
  constructor(private readonly urls: OpenMeteoUrls = openMeteoUrls(loadApiEnv())) {}

  async geocodeCity(name: string): Promise<GeoLocation | null> {
    const url = new URL(this.urls.geocodingUrl);
    url.search = new URLSearchParams({ name, count: "1", language: "en" }).toString();

    const { results } = geocodingResponseSchema.parse(await getJson(url));
    const match = results?.[0];
    if (!match) return null;

    return {
      name: match.name,
      country: match.country,
      region: match.admin1 ?? null,
      latitude: match.latitude,
      longitude: match.longitude,
    };
  }

  async fetchHourlyForecast(location: GeoLocation): Promise<Forecast> {
    const url = new URL(this.urls.forecastUrl);
    url.search = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      hourly: Object.values(HOURLY_VARIABLES).join(","),
      wind_speed_unit: "ms",
      timezone: "auto",
      timeformat: "unixtime",
      forecast_days: String(FORECAST_DAYS),
    }).toString();

    const { timezone, hourly } = forecastResponseSchema.parse(await getJson(url));
    const valueAt = (series: Array<number | null>, index: number) => series[index] ?? null;

    const points: HourlyPoint[] = hourly.time.map((unixSeconds, index) => ({
      time: currentLocalHour(timezone, new Date(unixSeconds * 1000)),
      temperature: valueAt(hourly[HOURLY_VARIABLES.temperature], index),
      windSpeed: valueAt(hourly[HOURLY_VARIABLES.windSpeed], index),
      windGusts: valueAt(hourly[HOURLY_VARIABLES.windGusts], index),
      precipitation: valueAt(hourly[HOURLY_VARIABLES.precipitation], index),
      precipitationProbability: valueAt(hourly[HOURLY_VARIABLES.precipitationProbability], index),
      humidity: valueAt(hourly[HOURLY_VARIABLES.humidity], index),
    }));

    return {
      city: location.name,
      country: location.country,
      region: location.region,
      latitude: location.latitude,
      longitude: location.longitude,
      timezone,
      fetchedAt: new Date().toISOString(),
      hourly: points,
    };
  }
}
