import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWeatherBundle } from "../weatherProviders";
import { DEFAULT_LOCATION } from "../geocoding";

const mockOpenMeteoPayload = {
  timezone: "Asia/Jakarta",
  elevation: 12,
  current: {
    time: "2026-12-31T19:00",
    temperature_2m: 29,
    relative_humidity_2m: 76,
    apparent_temperature: 33,
    is_day: 0,
    precipitation: 0,
    rain: 0,
    weather_code: 2,
    cloud_cover: 45,
    pressure_msl: 1011,
    wind_speed_10m: 12,
    wind_direction_10m: 270,
    wind_gusts_10m: 21,
  },
  hourly: {
    time: ["2026-12-31T19:00"],
    temperature_2m: [29],
    apparent_temperature: [33],
    relative_humidity_2m: [76],
    dew_point_2m: [24],
    precipitation_probability: [20],
    precipitation: [0],
    weather_code: [2],
    pressure_msl: [1011],
    cloud_cover: [45],
    visibility: [10000],
    wind_speed_10m: [12],
    wind_direction_10m: [270],
    wind_gusts_10m: [21],
    uv_index: [0],
    is_day: [0],
  },
  daily: {
    time: ["2026-12-31"],
    weather_code: [2],
    temperature_2m_max: [32],
    temperature_2m_min: [25],
    apparent_temperature_max: [36],
    apparent_temperature_min: [28],
    sunrise: ["2026-12-31T05:39"],
    sunset: ["2026-12-31T18:09"],
    daylight_duration: [45000],
    uv_index_max: [9.1],
    precipitation_sum: [0.5],
    precipitation_probability_max: [30],
    wind_speed_10m_max: [18],
    wind_gusts_10m_max: [28],
    wind_direction_10m_dominant: [270],
  },
};

const mockWeatherApiPayload = {
  location: {
    name: "Jakarta",
    region: "Jakarta",
    country: "Indonesia",
    tz_id: "Asia/Jakarta",
    localtime: "2026-12-31 19:00",
  },
  current: {
    temp_c: 28,
    feelslike_c: 32,
    humidity: 78,
    precip_mm: 0.2,
    cloud: 60,
    pressure_mb: 1009,
    wind_kph: 14,
    gust_kph: 22,
    wind_degree: 280,
    vis_km: 10,
    uv: 0,
    is_day: 0,
    condition: { text: "Partly cloudy", code: 1003 },
  },
  forecast: {
    forecastday: [
      {
        date: "2026-12-31",
        day: {
          maxtemp_c: 32,
          mintemp_c: 25,
          totalprecip_mm: 2,
          daily_chance_of_rain: 40,
          maxwind_kph: 18,
          uv: 8,
          condition: { text: "Partly cloudy", code: 1003 },
        },
        hour: [
          {
            time: "2026-12-31 19:00",
            temp_c: 28,
            feelslike_c: 32,
            humidity: 78,
            chance_of_rain: 30,
            precip_mm: 0.2,
            cloud: 60,
            pressure_mb: 1009,
            wind_kph: 14,
            gust_kph: 22,
            wind_degree: 280,
            vis_km: 10,
            uv: 0,
            is_day: 0,
            condition: { text: "Partly cloudy", code: 1003 },
          },
        ],
      },
    ],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fetchWeatherBundle (server-side /api/forecast)", () => {
  it("normalizes open-meteo envelope returned by /api/forecast", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ provider: "open-meteo", data: mockOpenMeteoPayload }), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const bundle = await fetchWeatherBundle(DEFAULT_LOCATION);
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/forecast?lat=${DEFAULT_LOCATION.lat.toFixed(4)}&lon=${DEFAULT_LOCATION.lon.toFixed(4)}`,
      expect.objectContaining({ headers: { Accept: "application/json" } })
    );
    expect(bundle.provider).toBe("open-meteo");
    expect(bundle.current.temperatureC).toBe(29);
    expect(bundle.daily).toHaveLength(1);
    expect(bundle.hourly).toHaveLength(1);
  });

  it("normalizes weatherapi failover envelope returned by /api/forecast", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ provider: "weatherapi", data: mockWeatherApiPayload }), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const bundle = await fetchWeatherBundle(DEFAULT_LOCATION);
    expect(bundle.provider).toBe("weatherapi-proxy");
    expect(bundle.current.temperatureC).toBe(28);
    expect(bundle.current.condition.label).toBe("Partly cloudy");
    expect(bundle.daily).toHaveLength(1);
    expect(bundle.hourly).toHaveLength(1);
  });
});
