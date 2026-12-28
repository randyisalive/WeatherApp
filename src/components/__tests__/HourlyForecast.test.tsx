import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { HourlyForecast } from "../HourlyForecast";
import { DEFAULT_UNITS } from "../../lib/units";
import type { HourlyPoint } from "../../types/weather";

const mockHourly: HourlyPoint[] = Array.from({ length: 6 }, (_, i) => ({
  time: `2026-12-28T${String(10 + i).padStart(2, "0")}:00`,
  temperatureC: 28 + i,
  feelsLikeC: 30 + i,
  humidityPct: 65,
  dewPointC: 21,
  precipitationProbabilityPct: i * 10,
  precipitationMm: i * 0.2,
  cloudCoverPct: 30 + i * 5,
  pressureHpa: 1012,
  windSpeedKmh: 10 + i * 2,
  windGustKmh: 16 + i * 2,
  windDirectionDeg: 180,
  visibilityKm: 10,
  uvIndex: 5,
  condition: { code: 2, label: "Partly cloudy", category: "partly-cloudy", isDay: true },
}));

describe("HourlyForecast", () => {
  it("switches chart metric tabs and updates selected hour readout", async () => {
    const user = userEvent.setup();
    render(<HourlyForecast hourly={mockHourly} units={DEFAULT_UNITS} />);

    expect(screen.getByRole("tab", { name: "Temp" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "Wind" }));
    expect(screen.getByRole("tab", { name: "Wind" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByText("12PM"));
    expect(screen.getByText("30°C")).toBeInTheDocument();
  });
});
