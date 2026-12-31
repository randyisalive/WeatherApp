import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "../current-weather";

const mockGeoResponse = {
  results: [
    {
      name: "Jakarta",
      admin1: "Jakarta",
      country: "Indonesia",
      country_code: "ID",
      latitude: -6.2146,
      longitude: 106.8451,
      timezone: "Asia/Jakarta",
      elevation: 12,
    },
  ],
};

const mockForecastResponse = {
  timezone: "Asia/Jakarta",
  elevation: 12,
  current: {
    time: "2026-12-31T19:15",
    temperature_2m: 28.4,
    relative_humidity_2m: 78,
    apparent_temperature: 33.1,
    is_day: 0,
    precipitation: 0.4,
    rain: 0.4,
    weather_code: 61,
    cloud_cover: 65,
    pressure_msl: 1010.2,
    wind_speed_10m: 12,
    wind_direction_10m: 270,
    wind_gusts_10m: 22,
  },
  hourly: {
    time: ["2026-12-31T19:00"],
    dew_point_2m: [24.2],
    visibility: [8500],
    uv_index: [0],
  },
  daily: {
    time: ["2026-12-31"],
    temperature_2m_min: [25.1],
    temperature_2m_max: [31.8],
    precipitation_probability_max: [65],
    uv_index_max: [9.2],
    sunrise: ["2026-12-31T05:39"],
    sunset: ["2026-12-31T18:09"],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/current-weather", () => {
  it("returns 204 on OPTIONS preflight with CORS headers", async () => {
    const res = await handler(
      new Request("http://localhost:5173/api/current-weather", { method: "OPTIONS" })
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("rejects non-GET requests with 405", async () => {
    const res = await handler(
      new Request("http://localhost:5173/api/current-weather?city=Jakarta", { method: "POST" })
    );
    expect(res.status).toBe(405);
  });

  it("returns 400 when neither city nor lat/lon is provided", async () => {
    const res = await handler(new Request("http://localhost:5173/api/current-weather"));
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toMatch(/city|lat/i);
  });

  it("returns 400 for invalid coordinates", async () => {
    const res = await handler(
      new Request("http://localhost:5173/api/current-weather?lat=999&lon=106")
    );
    expect(res.status).toBe(400);
  });

  it("geocodes city and returns normalized metric weather JSON", async () => {
    const fetchMock = vi.fn((url: string) => {
      if (url.includes("geocoding-api")) {
        return Promise.resolve(new Response(JSON.stringify(mockGeoResponse), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify(mockForecastResponse), { status: 200 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await handler(
      new Request("http://localhost:5173/api/current-weather?city=Jakarta")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=300");

    const data = (await res.json()) as {
      location: { name: string; country: string };
      current: { temperature: number; condition: { label: string }; windDirectionCompass: string };
      units: { system: string; temperature: string };
      summary: string;
      appUrl: string;
    };

    expect(data.location.name).toBe("Jakarta");
    expect(data.location.country).toBe("Indonesia");
    expect(data.current.temperature).toBe(28.4);
    expect(data.current.condition.label).toBe("Light rain");
    expect(data.current.windDirectionCompass).toBe("W");
    expect(data.units.system).toBe("metric");
    expect(data.summary).toContain("Jakarta, Indonesia: Light rain, 28.4°C");
    expect(data.appUrl).toContain("/weather/jakarta-id?");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns 404 when city geocoding finds no results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 }))
    );

    const res = await handler(
      new Request("http://localhost:5173/api/current-weather?city=NoSuchCityXYZ")
    );
    expect(res.status).toBe(404);
  });

  it("skips geocoding when lat/lon are given and converts imperial units", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(mockForecastResponse), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await handler(
      new Request("http://localhost:5173/api/current-weather?lat=-6.21&lon=106.85&units=imperial")
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const data = (await res.json()) as {
      current: { temperature: number; windSpeed: number };
      units: { system: string; temperature: string; wind: string };
    };
    expect(data.units.system).toBe("imperial");
    expect(data.units.temperature).toBe("°F");
    expect(data.units.wind).toBe("mph");
    expect(data.current.temperature).toBe(83.1);
    expect(data.current.windSpeed).toBe(7.5);
  });
});
