import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryCacheStore } from "@/common/cache";
import { FORECAST_CACHE_MAX_ENTRIES, OpenMeteoClient, WeatherRepository } from "@/modules/weather";
import forecastLyon from "@tests/fixtures/weather/forecast-lyon.json";
import geocodingEmpty from "@tests/fixtures/weather/geocoding-empty.json";
import geocodingLyon from "@tests/fixtures/weather/geocoding-lyon.json";
import { isWeatherError, type Forecast } from "@/modules/weather/weather.types";

const forecastCache = new InMemoryCacheStore({ maxEntries: FORECAST_CACHE_MAX_ENTRIES });
const weatherRepository = new WeatherRepository(new OpenMeteoClient(), forecastCache);


type FetchHandler = (url: URL) => Response | Promise<Response>;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function stubFetch({
  geocoding = () => json(geocodingLyon),
  forecast = () => json(forecastLyon),
}: { geocoding?: FetchHandler; forecast?: FetchHandler } = {}) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    void init;
    const url = new URL(input instanceof Request ? input.url : input);
    return url.host.startsWith("geocoding") ? geocoding(url) : forecast(url);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function requestedUrl(fetchMock: ReturnType<typeof stubFetch>, host: string): URL {
  const call = fetchMock.mock.calls.find(([input]) => new URL(String(input)).host.startsWith(host));
  if (!call) throw new Error(`no request to ${host}`);
  return new URL(String(call[0]));
}

function asForecast(result: Awaited<ReturnType<typeof weatherRepository.getForecast>>): Forecast {
  if (isWeatherError(result)) throw new Error(`unexpected error ${result.error}`);
  return result;
}

describe("getForecast", () => {
  beforeEach(() => weatherRepository.clearCache());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("returns a compact forecast for Lyon", async () => {
    stubFetch();
    const forecast = asForecast(await weatherRepository.getForecast("Lyon"));
    expect(forecast).toMatchObject({
      city: "Lyon",
      country: "France",
      region: "Auvergne-Rhône-Alpes",
      timezone: "Europe/Paris",
    });
    expect(forecast.hourly).toHaveLength(72);
    expect(forecast.hourly[0]).toEqual({
      time: "2026-11-11T00:00",
      temperature: 15.9,
      windSpeed: 1.5,
      windGusts: 2.2,
      precipitation: 0,
      precipitationProbability: 3,
      humidity: 89,
    });
  });

  it("keeps missing hourly values as null", async () => {
    stubFetch();
    const forecast = asForecast(await weatherRepository.getForecast("Lyon"));
    expect(forecast.hourly[10].windSpeed).toBeNull();
    expect(forecast.hourly[11].windSpeed).toBeNull();
    expect(forecast.hourly[12].windSpeed).toEqual(expect.any(Number));
  });

  it("returns city_not_found when geocoding has no results", async () => {
    stubFetch({ geocoding: () => json(geocodingEmpty) });
    expect(await weatherRepository.getForecast("Xyzzyqwv")).toEqual({ error: "city_not_found" });
  });

  it("returns city_not_found for a blank name without calling the API", async () => {
    const fetchMock = stubFetch();
    expect(await weatherRepository.getForecast("   ")).toEqual({ error: "city_not_found" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns weather_unavailable on a 5xx from the forecast API", async () => {
    stubFetch({ forecast: () => json({ error: true }, 503) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("returns weather_unavailable on a 5xx from the geocoding API", async () => {
    stubFetch({ geocoding: () => json({ error: true }, 500) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("returns weather_unavailable when fetch rejects", async () => {
    stubFetch({ forecast: () => Promise.reject(new TypeError("fetch failed")) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("returns weather_unavailable on a non-JSON body", async () => {
    stubFetch({ forecast: () => new Response("<html>oops</html>", { status: 200 }) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("returns weather_unavailable when the response shape is unexpected", async () => {
    stubFetch({ forecast: () => json({ hourly: { time: "not-an-array" } }) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("returns weather_unavailable when the request times out", async () => {
    stubFetch({ forecast: () => Promise.reject(new DOMException("timed out", "TimeoutError")) });
    expect(await weatherRepository.getForecast("Lyon")).toEqual({ error: "weather_unavailable" });
  });

  it("passes an abort signal to every request", async () => {
    const fetchMock = stubFetch();
    await weatherRepository.getForecast("Lyon");
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });

  it("sends an encoded geocoding request with language=en and count=1", async () => {
    const fetchMock = stubFetch();
    await weatherRepository.getForecast("Lyon");
    const url = requestedUrl(fetchMock, "geocoding");
    expect(url.searchParams.get("name")).toBe("Lyon");
    expect(url.searchParams.get("count")).toBe("1");
    expect(url.searchParams.get("language")).toBe("en");
  });

  it("sends the forecast request with the agreed parameters", async () => {
    const fetchMock = stubFetch();
    await weatherRepository.getForecast("Lyon");
    const url = requestedUrl(fetchMock, "api");
    expect(url.searchParams.get("latitude")).toBe("45.74906");
    expect(url.searchParams.get("longitude")).toBe("4.84789");
    expect(url.searchParams.get("wind_speed_unit")).toBe("ms");
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("forecast_days")).toBe("3");
    expect(url.searchParams.get("hourly")?.split(",").sort()).toEqual(
      ["precipitation", "precipitation_probability", "relative_humidity_2m", "temperature_2m", "wind_gusts_10m", "wind_speed_10m"],
    );
  });

  it("uses the injected Open-Meteo URLs", async () => {
    const injected = new WeatherRepository(
      new OpenMeteoClient({ geocodingUrl: "https://geo.example.com/v1/search", forecastUrl: "https://forecast.example.com/v1/forecast" }),
      new InMemoryCacheStore({ maxEntries: 10 }),
    );
    const fetchMock = vi.fn(async (input: string | URL) =>
      new URL(String(input)).host === "geo.example.com" ? json(geocodingLyon) : json(forecastLyon),
    );
    vi.stubGlobal("fetch", fetchMock);
    asForecast(await injected.getForecast("Lyon"));
    expect(fetchMock.mock.calls.map(([input]) => new URL(String(input)).host)).toEqual([
      "geo.example.com",
      "forecast.example.com",
    ]);
  });

  it("serves a differently spaced and cased name from cache", async () => {
    const fetchMock = stubFetch();
    await weatherRepository.getForecast("Lyon");
    await weatherRepository.getForecast(" lyon ");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sets fetchedAt on a fresh forecast and returns the same time from the cache", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T05:12:00Z"));
    stubFetch();
    const first = await weatherRepository.getForecast("Lyon");
    vi.setSystemTime(new Date("2026-12-17T05:17:00Z"));
    const second = await weatherRepository.getForecast("Lyon");
    vi.useRealTimers();

    expect(isWeatherError(first)).toBe(false);
    expect(isWeatherError(second)).toBe(false);
    expect((first as Forecast).fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect((second as Forecast).fetchedAt).toBe((first as Forecast).fetchedAt);
  });

  it("two fields at the same coordinates each get their own name from the shared cache", async () => {
    stubFetch();
    const first = asForecast(await weatherRepository.getForecastAt({ name: "Alice's wheat", latitude: 45.76, longitude: 4.84 }));
    const second = asForecast(await weatherRepository.getForecastAt({ name: "Bob's corn", latitude: 45.76, longitude: 4.84 }));
    expect(first.city).toBe("Alice's wheat");
    expect(second.city).toBe("Bob's corn");
  });

  it("refetches after the cache entry expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const fetchMock = stubFetch();
    vi.setSystemTime(new Date("2026-11-11T10:00:00Z"));
    await weatherRepository.getForecast("Lyon");
    vi.setSystemTime(new Date("2026-11-11T10:16:00Z"));
    await weatherRepository.getForecast("Lyon");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("evicts the oldest entry when the cache is full", async () => {
    const fetchMock = stubFetch();
    for (let index = 0; index < FORECAST_CACHE_MAX_ENTRIES; index += 1) {
      await weatherRepository.getForecast(`Lyon${index}`);
    }
    expect(forecastCache.size).toBe(FORECAST_CACHE_MAX_ENTRIES);

    await weatherRepository.getForecast("Overflow");
    expect(forecastCache.size).toBe(FORECAST_CACHE_MAX_ENTRIES);

    const callsBefore = fetchMock.mock.calls.length;
    await weatherRepository.getForecast("Lyon0");
    expect(fetchMock.mock.calls.length).toBe(callsBefore + 2);
  });

  it("keeps a recently used entry when evicting", async () => {
    const fetchMock = stubFetch();
    for (let index = 0; index < FORECAST_CACHE_MAX_ENTRIES; index += 1) {
      await weatherRepository.getForecast(`Lyon${index}`);
    }
    await weatherRepository.getForecast("Lyon0");
    await weatherRepository.getForecast("Overflow");

    const callsBefore = fetchMock.mock.calls.length;
    await weatherRepository.getForecast("Lyon0");
    expect(fetchMock.mock.calls.length).toBe(callsBefore);
  });

  it("drops an expired entry when it is read", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    stubFetch();
    vi.setSystemTime(new Date("2026-11-11T10:00:00Z"));
    await weatherRepository.getForecast("Lyon");
    vi.setSystemTime(new Date("2026-11-11T10:16:00Z"));
    stubFetch({ forecast: () => json({}, 503) });
    await weatherRepository.getForecast("Lyon");
    expect(forecastCache.size).toBe(0);
  });

  it("labels hours in real local time across a daylight-saving switch", async () => {
    const switchNight = [0, 1, 2, 3].map((hour) => Date.UTC(2025, 2, 30, hour) / 1000);
    const series = [1, 1, 1, 1];
    stubFetch({
      forecast: () =>
        json({
          timezone: "Europe/Paris",
          hourly: {
            time: switchNight,
            temperature_2m: series,
            wind_speed_10m: series,
            wind_gusts_10m: series,
            precipitation: series,
            precipitation_probability: series,
            relative_humidity_2m: series,
          },
        }),
    });
    const forecast = asForecast(await weatherRepository.getForecast("Lyon"));
    expect(forecast.hourly.map((point) => point.time)).toEqual([
      "2025-03-30T01:00",
      "2025-03-30T03:00",
      "2025-03-30T04:00",
      "2025-03-30T05:00",
    ]);
  });

  it("asks Open-Meteo for unix timestamps", async () => {
    const fetchMock = stubFetch();
    await weatherRepository.getForecast("Lyon");
    expect(requestedUrl(fetchMock, "api").searchParams.get("timeformat")).toBe("unixtime");
  });

  it("refetches after local midnight even within the cache TTL", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const fetchMock = stubFetch();
    vi.setSystemTime(new Date("2026-11-11T22:55:00Z"));
    await weatherRepository.getForecast("Lyon");
    vi.setSystemTime(new Date("2026-11-11T23:05:00Z"));
    await weatherRepository.getForecast("Lyon");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("does not cache failures", async () => {
    const fetchMock = stubFetch({ forecast: () => json({}, 503) });
    await weatherRepository.getForecast("Lyon");
    stubFetch();
    asForecast(await weatherRepository.getForecast("Lyon"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
