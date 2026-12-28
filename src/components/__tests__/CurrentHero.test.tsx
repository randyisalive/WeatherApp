import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CurrentHero } from "../CurrentHero";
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
  hourly: [],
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

describe("CurrentHero", () => {
  it("renders city, temperature, condition, and provider badge", () => {
    render(
      <CurrentHero
        bundle={mockBundle}
        units={DEFAULT_UNITS}
        isFetching={false}
        onRefresh={vi.fn()}
      />
    );

    expect(screen.getByText("Jakarta")).toBeInTheDocument();
    expect(screen.getByText("31°C")).toBeInTheDocument();
    expect(screen.getByText("Partly cloudy")).toBeInTheDocument();
    expect(screen.getByText("Open-Meteo")).toBeInTheDocument();
  });

  it("switches rendered values when units change to imperial", () => {
    render(
      <CurrentHero
        bundle={mockBundle}
        units={{
          temperature: "F",
          wind: "mph",
          precipitation: "in",
          pressure: "inHg",
          distance: "mi",
        }}
        isFetching={false}
        onRefresh={vi.fn()}
      />
    );

    expect(screen.getByText("88°F")).toBeInTheDocument();
    expect(screen.getByText("9 mph")).toBeInTheDocument();
  });
});
