import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DailyForecastList } from "../DailyForecastList";
import { DEFAULT_UNITS } from "../../lib/units";
import type { DailyForecast } from "../../types/weather";

const mockDaily: DailyForecast[] = [
  {
    date: "2026-12-28",
    tempMinC: 24,
    tempMaxC: 31,
    feelsLikeMinC: 26,
    feelsLikeMaxC: 35,
    precipitationMm: 4.5,
    precipitationProbabilityPct: 60,
    windSpeedMaxKmh: 16,
    windGustMaxKmh: 28,
    windDirectionDominantDeg: 270,
    uvIndexMax: 8.5,
    sunrise: "2026-12-28T05:38",
    sunset: "2026-12-28T18:08",
    daylightDurationSec: 45_000,
    daylightDeltaSec: 60,
    condition: { code: 61, label: "Light rain", category: "rain", isDay: true },
  },
];

describe("DailyForecastList", () => {
  it("opens and closes day breakdown modal", async () => {
    const user = userEvent.setup();
    render(<DailyForecastList daily={mockDaily} units={DEFAULT_UNITS} />);

    await user.click(screen.getByText("Today"));
    expect(screen.getByRole("dialog", { name: "Daily forecast breakdown" })).toBeInTheDocument();
    expect(screen.getByText("Light rain")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close breakdown" }));
    expect(
      screen.queryByRole("dialog", { name: "Daily forecast breakdown" })
    ).not.toBeInTheDocument();
  });
});
