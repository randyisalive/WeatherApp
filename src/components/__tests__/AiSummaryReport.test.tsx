import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AiSummaryReport } from "../AiSummaryReport";
import { DEFAULT_UNITS } from "../../lib/units";
import { DEFAULT_LOCATION } from "../../services/geocoding";
import type { WeatherBundle } from "../../types/weather";

const mockBundle: WeatherBundle = {
  location: DEFAULT_LOCATION,
  current: {
    time: "2026-12-28T10:00",
    temperatureC: 31,
    feelsLikeC: 35,
    humidityPct: 72,
    dewPointC: 25,
    precipitationMm: 0.4,
    rainMm: 0.4,
    cloudCoverPct: 45,
    pressureHpa: 1010,
    pressureTrend: "steady",
    windSpeedKmh: 14,
    windGustKmh: 24,
    windDirectionDeg: 290,
    visibilityKm: 10,
    uvIndex: 7.4,
    condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
  },
  hourly: [
    {
      time: "2026-12-28T10:00",
      temperatureC: 31,
      feelsLikeC: 35,
      humidityPct: 72,
      dewPointC: 25,
      precipitationProbabilityPct: 45,
      precipitationMm: 0.4,
      cloudCoverPct: 45,
      pressureHpa: 1010,
      windSpeedKmh: 14,
      windGustKmh: 24,
      windDirectionDeg: 290,
      visibilityKm: 10,
      uvIndex: 7.4,
      condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
    },
  ],
  daily: [
    {
      date: "2026-12-28",
      tempMinC: 25,
      tempMaxC: 32,
      feelsLikeMinC: 28,
      feelsLikeMaxC: 37,
      precipitationMm: 2.1,
      precipitationProbabilityPct: 45,
      windSpeedMaxKmh: 18,
      windGustMaxKmh: 28,
      windDirectionDominantDeg: 290,
      uvIndexMax: 9.2,
      sunrise: "2026-12-28T05:38",
      sunset: "2026-12-28T18:08",
      daylightDurationSec: 45_000,
      daylightDeltaSec: 60,
      condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
    },
  ],
  alerts: [],
  provider: "open-meteo",
  fetchedAt: "2026-12-28T03:00:00.000Z",
};

function renderWithQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <AiSummaryReport bundle={mockBundle} units={DEFAULT_UNITS} />
    </QueryClientProvider>
  );
}

const sampleCompletion = JSON.stringify({
  headline: "Warm, humid morning with strong UV",
  summary: "Current temp is 31°C feeling like 35°C under partly cloudy skies.",
  riskLevel: "moderate",
  highlights: ["Peak UV reaches 9.2", "Rain probability 45%"],
  recommendations: {
    clothing: "Light breathable shirt and sunglasses.",
    outdoorWindow: "Early morning before UV peaks.",
    travel: "Good visibility at 10 km.",
  },
});

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key);
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
  };
}

beforeEach(() => {
  vi.stubEnv("VITE_AI_SUMMARY_AUTO", "false");
  Object.defineProperty(window, "localStorage", {
    value: createMemoryStorage(),
    configurable: true,
    writable: true,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AiSummaryReport", () => {
  it("generates and renders report from idle state when clicking Generate Report", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            model: "gemini-2.5-flash",
            choices: [{ message: { content: sampleCompletion } }],
            usage: { total_tokens: 210 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    renderWithQueryClient();
    expect(screen.getByText(/Ready to summarize Jakarta's forecast/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Generate Report" }));

    expect(await screen.findByText("Warm, humid morning with strong UV")).toBeInTheDocument();
    expect(screen.getByText(/Current temp is 31°C/i)).toBeInTheDocument();
    expect(screen.getByText("Peak UV reaches 9.2")).toBeInTheDocument();
    expect(screen.getByText("Light breathable shirt and sunglasses.")).toBeInTheDocument();
    expect(screen.getByText("gemini-2.5-flash")).toBeInTheDocument();
    expect(screen.getByText("Moderate risk")).toBeInTheDocument();
  });

  it("opens 9Router config panel, updates settings, and fetches models", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [{ id: "combo/weather-fast" }, { id: "openai/gpt-4o-mini" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithQueryClient();

    await user.click(screen.getByRole("button", { name: "Configure 9Router settings" }));

    const urlInput = screen.getByLabelText("9Router Endpoint URL");
    await user.clear(urlInput);
    await user.type(urlInput, "http://127.0.0.1:20128/v1");

    await user.click(screen.getByRole("button", { name: "Fetch Models" }));

    expect(await screen.findByText("Connected — found 2 models.")).toBeInTheDocument();
    const chip = screen.getByRole("button", { name: "combo/weather-fast" });
    await user.click(chip);

    expect(screen.getByLabelText("Model / Combo Alias")).toHaveValue("combo/weather-fast");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://127.0.0.1:20128/v1/models",
      expect.objectContaining({ method: "GET" })
    );
  });

  it("displays error banner with Retry and Configure buttons on failure", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: { message: "Model unavailable" } }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    renderWithQueryClient();
    await user.click(screen.getByRole("button", { name: "Generate Report" }));

    expect(await screen.findByText(/Model unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Configure 9Router" }));
    expect(screen.getByLabelText("9Router Endpoint URL")).toBeInTheDocument();
  });

  it("copies formatted markdown report to clipboard", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            model: "default",
            choices: [{ message: { content: sampleCompletion } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    renderWithQueryClient();
    await user.click(screen.getByRole("button", { name: "Generate Report" }));
    expect(await screen.findByText("Warm, humid morning with strong UV")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy report" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0]).toContain("## AI Weather Summary — Jakarta");
    expect(writeText.mock.calls[0]?.[0]).toContain("Warm, humid morning with strong UV");
  });
});
