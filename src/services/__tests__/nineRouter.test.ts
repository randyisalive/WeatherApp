import { afterEach, describe, expect, it, vi } from "vitest";
import {
  NineRouterError,
  buildWeatherContext,
  fetchNineRouterModels,
  formatReportAsMarkdown,
  generateWeatherSummary,
  parseAiSummaryContent,
} from "../nineRouter";
import { DEFAULT_UNITS, IMPERIAL_UNITS } from "../../lib/units";
import { DEFAULT_LOCATION } from "../geocoding";
import type { NineRouterConfig } from "../../types/aiSummary";
import type { WeatherBundle } from "../../types/weather";

const mockBundle: WeatherBundle = {
  location: DEFAULT_LOCATION,
  current: {
    time: "2026-12-28T10:00",
    temperatureC: 30,
    feelsLikeC: 34,
    humidityPct: 75,
    dewPointC: 25,
    precipitationMm: 0.6,
    rainMm: 0.6,
    cloudCoverPct: 50,
    pressureHpa: 1011,
    pressureTrend: "falling",
    windSpeedKmh: 16,
    windGustKmh: 28,
    windDirectionDeg: 270,
    visibilityKm: 10,
    uvIndex: 7.2,
    condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
  },
  hourly: [
    {
      time: "2026-12-28T10:00",
      temperatureC: 30,
      feelsLikeC: 34,
      humidityPct: 75,
      dewPointC: 25,
      precipitationProbabilityPct: 20,
      precipitationMm: 0.2,
      cloudCoverPct: 50,
      pressureHpa: 1011,
      windSpeedKmh: 16,
      windGustKmh: 24,
      windDirectionDeg: 270,
      visibilityKm: 10,
      uvIndex: 7.2,
      condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
    },
    {
      time: "2026-12-28T15:00",
      temperatureC: 32,
      feelsLikeC: 37,
      humidityPct: 78,
      dewPointC: 27,
      precipitationProbabilityPct: 70,
      precipitationMm: 3.4,
      cloudCoverPct: 80,
      pressureHpa: 1009,
      windSpeedKmh: 20,
      windGustKmh: 35,
      windDirectionDeg: 280,
      visibilityKm: 7,
      uvIndex: 8.5,
      condition: { code: 61, label: "Slight rain", category: "rain", isDay: true },
    },
  ],
  daily: [
    {
      date: "2026-12-28",
      tempMinC: 25,
      tempMaxC: 32,
      feelsLikeMinC: 28,
      feelsLikeMaxC: 37,
      precipitationMm: 3.6,
      precipitationProbabilityPct: 70,
      windSpeedMaxKmh: 20,
      windGustMaxKmh: 35,
      windDirectionDominantDeg: 280,
      uvIndexMax: 8.5,
      sunrise: "2026-12-28T05:38",
      sunset: "2026-12-28T18:08",
      daylightDurationSec: 45_000,
      daylightDeltaSec: 60,
      condition: { code: 61, label: "Slight rain", category: "rain", isDay: true },
    },
  ],
  alerts: [],
  provider: "open-meteo",
  fetchedAt: "2026-12-28T03:00:00.000Z",
};

const baseConfig: NineRouterConfig = {
  baseUrl: "http://localhost:20128/v1",
  apiKey: "sk-9router-test",
  model: "combo/fast",
  style: "concise",
  autoGenerate: false,
  useServerProxy: false,
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("buildWeatherContext", () => {
  it("formats metric weather telemetry cleanly", () => {
    const context = buildWeatherContext(mockBundle, DEFAULT_UNITS);
    expect(context).toContain("Jakarta");
    expect(context).toContain("30°C");
    expect(context).toContain("16 km/h W");
    expect(context).toContain("1011 hPa (falling)");
    expect(context).toContain("Peak rain chance 70% around 15:00");
    expect(context).toContain("Next 5-day outlook:");
  });

  it("formats imperial weather telemetry when units change", () => {
    const context = buildWeatherContext(mockBundle, IMPERIAL_UNITS);
    expect(context).toContain("86°F");
    expect(context).toContain("10 mph W");
    expect(context).toContain("inHg");
    expect(context).toContain("in");
  });
});

describe("parseAiSummaryContent", () => {
  it("parses clean JSON response", () => {
    const raw = JSON.stringify({
      headline: "Warm morning with afternoon showers",
      summary: "Currently 30°C and humid, with rain chances peaking at 70% around 15:00.",
      riskLevel: "moderate",
      highlights: ["High humidity at 75%", "Gusts up to 35 km/h"],
      recommendations: {
        clothing: "Breathable layers and a compact umbrella.",
        outdoorWindow: "Best outdoors before 13:00.",
        travel: "Expect slick roads around 15:00.",
      },
    });
    const parsed = parseAiSummaryContent(raw);
    expect(parsed.rawFallback).toBeUndefined();
    expect(parsed.headline).toBe("Warm morning with afternoon showers");
    expect(parsed.riskLevel).toBe("moderate");
    expect(parsed.highlights).toHaveLength(2);
    expect(parsed.recommendations.clothing).toContain("umbrella");
  });

  it("parses JSON wrapped in <think> tags and markdown code fences", () => {
    const raw = `<think>Evaluating temperature and rain peak.</think>
\`\`\`json
{
  "headline": "Humid afternoon rain ahead",
  "summary": "Expect showers later today.",
  "riskLevel": "elevated",
  "highlights": ["Rain chance 70%", "Max UV 8.5"],
  "recommendations": {
    "clothing": "Light rain shell",
    "outdoorWindow": "Morning before noon",
    "travel": "Allow extra transit time"
  }
}
\`\`\``;
    const parsed = parseAiSummaryContent(raw);
    expect(parsed.rawFallback).toBeUndefined();
    expect(parsed.headline).toBe("Humid afternoon rain ahead");
    expect(parsed.riskLevel).toBe("elevated");
    expect(parsed.highlights).toEqual(["Rain chance 70%", "Max UV 8.5"]);
  });

  it("falls back gracefully to plain text when JSON is invalid", () => {
    const raw = `Warm and breezy day\n- Temp around 30°C\n- Showers possible around 15:00`;
    const parsed = parseAiSummaryContent(raw);
    expect(parsed.rawFallback).toBe(true);
    expect(parsed.headline).toBe("Warm and breezy day");
    expect(parsed.riskLevel).toBe("low");
    expect(parsed.highlights).toEqual(["Temp around 30°C", "Showers possible around 15:00"]);
  });
});

describe("fetchNineRouterModels", () => {
  it("fetches and sorts available models with bearer auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            { id: "openai/gpt-4o-mini", owned_by: "openai" },
            { id: "anthropic/claude-sonnet", owned_by: "anthropic" },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const models = await fetchNineRouterModels(baseConfig);
    expect(models.map((m) => m.id)).toEqual([
      "anthropic/claude-sonnet",
      "openai/gpt-4o-mini",
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:20128/v1/models",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-9router-test",
        }),
      })
    );
  });
});

describe("generateWeatherSummary", () => {
  it("sends chat completion request with auth header and parses usage", async () => {
    const completionContent = JSON.stringify({
      headline: "Warm & humid with late showers",
      summary: "Temperatures peak near 32°C before showers arrive around 15:00.",
      riskLevel: "moderate",
      highlights: ["Feels like 34°C right now", "Peak rain chance 70%"],
      recommendations: {
        clothing: "Wear light breathable clothes and carry an umbrella.",
        outdoorWindow: "Head out before 13:00.",
        travel: "Wet roads possible mid-afternoon.",
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          model: "combo/fast-v2",
          choices: [{ message: { content: completionContent } }],
          usage: { prompt_tokens: 180, completion_tokens: 95, total_tokens: 275 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const report = await generateWeatherSummary(mockBundle, DEFAULT_UNITS, baseConfig);
    expect(report.headline).toBe("Warm & humid with late showers");
    expect(report.model).toBe("combo/fast-v2");
    expect(report.provider).toBe("9router");
    expect(report.usage?.totalTokens).toBe(275);
    expect(report.latencyMs).toBeGreaterThanOrEqual(0);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:20128/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer sk-9router-test",
          "Content-Type": "application/json",
        }),
      })
    );

    const markdown = formatReportAsMarkdown(report, mockBundle);
    expect(markdown).toContain("## AI Weather Summary — Jakarta");
    expect(markdown).toContain("**Warm & humid with late showers**");
    expect(markdown).toContain("combo/fast-v2");
  });

  it("classifies 401 responses as auth errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: "Invalid API key" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(
      generateWeatherSummary(mockBundle, DEFAULT_UNITS, baseConfig)
    ).rejects.toMatchObject({
      name: "NineRouterError",
      code: "auth",
      status: 401,
    });
  });

  it("classifies network TypeError with helpful 9Router hint", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    let caught: unknown;
    try {
      await generateWeatherSummary(mockBundle, DEFAULT_UNITS, baseConfig);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(NineRouterError);
    expect((caught as NineRouterError).code).toBe("network");
    expect((caught as NineRouterError).message).toContain("http://localhost:20128/v1");
  });
});
