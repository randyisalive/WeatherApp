import { afterEach, describe, expect, it, vi } from "vitest";
import healthHandler from "../health";
import forecastHandler from "../forecast";
import geocodeHandler from "../geocode";
import aiModelsHandler from "../ai-models";
import { handleApiRequest } from "../../server/apiRouter";

const mockOpenMeteoFull = {
  timezone: "Asia/Jakarta",
  elevation: 12,
  current: {
    time: "2026-12-31T19:00",
    temperature_2m: 28,
    relative_humidity_2m: 78,
    apparent_temperature: 32,
    is_day: 0,
    precipitation: 0,
    rain: 0,
    weather_code: 2,
    cloud_cover: 50,
    pressure_msl: 1010,
    wind_speed_10m: 12,
    wind_direction_10m: 270,
    wind_gusts_10m: 20,
  },
  hourly: {
    time: ["2026-12-31T19:00"],
    temperature_2m: [28],
    apparent_temperature: [32],
    relative_humidity_2m: [78],
    dew_point_2m: [24],
    precipitation_probability: [10],
    precipitation: [0],
    weather_code: [2],
    pressure_msl: [1010],
    cloud_cover: [50],
    visibility: [10000],
    wind_speed_10m: [12],
    wind_direction_10m: [270],
    wind_gusts_10m: [20],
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
    uv_index_max: [9],
    precipitation_sum: [1],
    precipitation_probability_max: [40],
    wind_speed_10m_max: [18],
    wind_gusts_10m_max: [28],
    wind_direction_10m_dominant: [270],
  },
};

const mockWeatherApiPayload = {
  location: { name: "Tokyo", region: "Tokyo", country: "Japan", tz_id: "Asia/Tokyo", localtime: "2026-12-31 19:00" },
  current: {
    temp_c: 10,
    feelslike_c: 8,
    humidity: 55,
    precip_mm: 0,
    cloud: 20,
    pressure_mb: 1018,
    wind_kph: 14,
    gust_kph: 22,
    wind_degree: 90,
    vis_km: 16,
    uv: 0,
    is_day: 0,
    condition: { text: "Clear", code: 1000 },
  },
  forecast: { forecastday: [] },
};

const originalEnv = { ...process.env };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, originalEnv);
});

describe("GET /api/health", () => {
  it("returns ok status and boolean provider flags without leaking keys", async () => {
    process.env.WEATHERAPI_KEY = "super-secret-key";
    delete process.env.OPENWEATHER_API_KEY;

    const res = await healthHandler(new Request("http://localhost:3000/api/health"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");

    const text = await res.text();
    expect(text).not.toContain("super-secret-key");

    const data = JSON.parse(text) as {
      status: string;
      providers: { openMeteo: boolean; weatherApi: boolean; openWeather: boolean };
    };
    expect(data.status).toBe("ok");
    expect(data.providers.openMeteo).toBe(true);
    expect(data.providers.weatherApi).toBe(true);
    expect(data.providers.openWeather).toBe(false);
  });

  it("rejects non-GET methods with 405", async () => {
    const res = await healthHandler(
      new Request("http://localhost:3000/api/health", { method: "POST" })
    );
    expect(res.status).toBe(405);
  });
});

describe("GET /api/forecast", () => {
  it("validates lat/lon coordinates", async () => {
    const resMissing = await forecastHandler(new Request("http://localhost:3000/api/forecast"));
    expect(resMissing.status).toBe(400);

    const resInvalid = await forecastHandler(
      new Request("http://localhost:3000/api/forecast?lat=999&lon=10")
    );
    expect(resInvalid.status).toBe(400);
  });

  it("fetches Open-Meteo data and serves subsequent requests from cache", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(mockOpenMeteoFull), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await forecastHandler(
      new Request("http://localhost:3000/api/forecast?lat=12.34&lon=56.78")
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    expect(first.headers.get("X-Weather-Provider")).toBe("open-meteo");

    const firstBody = (await first.json()) as { provider: string; data: { timezone: string } };
    expect(firstBody.provider).toBe("open-meteo");
    expect(firstBody.data.timezone).toBe("Asia/Jakarta");

    const second = await forecastHandler(
      new Request("http://localhost:3000/api/forecast?lat=12.34&lon=56.78")
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("fails over server-side to WeatherAPI when Open-Meteo fails and WEATHERAPI_KEY is set", async () => {
    process.env.WEATHERAPI_KEY = "test-weatherapi-key";
    const fetchMock = vi.fn((url: string) => {
      if (url.includes("open-meteo")) {
        return Promise.resolve(new Response("upstream error", { status: 500 }));
      }
      return Promise.resolve(new Response(JSON.stringify(mockWeatherApiPayload), { status: 200 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await forecastHandler(
      new Request("http://localhost:3000/api/forecast?lat=35.68&lon=139.65")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Weather-Provider")).toBe("weatherapi");

    const body = (await res.json()) as { provider: string; data: { current: { temp_c: number } } };
    expect(body.provider).toBe("weatherapi");
    expect(body.data.current.temp_c).toBe(10);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns 502 when upstream fails and no fallback key is configured", async () => {
    delete process.env.WEATHERAPI_KEY;
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network down")));

    const res = await forecastHandler(
      new Request("http://localhost:3000/api/forecast?lat=-45.12&lon=170.34")
    );
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("GET /api/geocode", () => {
  it("returns 400 when query is too short", async () => {
    const res = await geocodeHandler(new Request("http://localhost:3000/api/geocode?q=a"));
    expect(res.status).toBe(400);
  });

  it("returns geocoding results and caches repeated queries", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [{ id: 1, name: "Bandung", latitude: -6.91, longitude: 107.61, country: "Indonesia" }],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const first = await geocodeHandler(
      new Request("http://localhost:3000/api/geocode?q=Bandung&count=5")
    );
    expect(first.status).toBe(200);
    expect(first.headers.get("X-Cache")).toBe("MISS");
    const firstData = (await first.json()) as { results: Array<{ name: string }> };
    expect(firstData.results).toHaveLength(1);
    expect(firstData.results[0]?.name).toBe("Bandung");

    const second = await geocodeHandler(
      new Request("http://localhost:3000/api/geocode?q=bandung&count=5")
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("X-Cache")).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns empty results array when upstream omits results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }))
    );

    const res = await geocodeHandler(
      new Request("http://localhost:3000/api/geocode?q=ZzzNoMatchTown")
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { results: unknown[] };
    expect(data.results).toEqual([]);
  });
});

describe("GET /api/ai-models", () => {
  it("forwards Authorization header using server-side NINEROUTER_API_KEY", async () => {
    process.env.NINEROUTER_BASE_URL = "http://9router.internal:20128/v1";
    process.env.NINEROUTER_API_KEY = "sk-server-key";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: [{ id: "gemini-2.5-flash" }] }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await aiModelsHandler(new Request("http://localhost:3000/api/ai-models"));
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://9router.internal:20128/v1/models",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-server-key",
        }),
      })
    );
  });

  it("returns 502 when 9Router upstream is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));

    const res = await aiModelsHandler(new Request("http://localhost:3000/api/ai-models"));
    expect(res.status).toBe(502);
  });
});

describe("server/apiRouter", () => {
  it("returns null for non-API paths", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/weather/jakarta-id"));
    expect(res).toBeNull();
  });

  it("returns 404 JSON for unknown /api/* routes", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/api/does-not-exist"));
    expect(res).not.toBeNull();
    expect(res?.status).toBe(404);
    const data = (await res?.json()) as { error: string };
    expect(data.error).toMatch(/not found/i);
  });

  it("dispatches known API routes such as /api/health", async () => {
    const res = await handleApiRequest(new Request("http://localhost:3000/api/health"));
    expect(res?.status).toBe(200);
    const data = (await res?.json()) as { status: string };
    expect(data.status).toBe("ok");
  });
});
