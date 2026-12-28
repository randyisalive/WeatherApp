import { describe, expect, it } from "vitest";
import {
  calculatePressureTrend,
  formatDaylightDelta,
  formatDuration,
  formatHourLabel,
  getDewPointComfort,
  getMoonPhase,
  getTimeOfDayBand,
  getUvCategory,
  slugifyLocation,
} from "../weatherMath";

describe("weatherMath helpers", () => {
  it("computes pressure trend from 3-hour delta", () => {
    expect(calculatePressureTrend(1018, 1015)).toBe("rising");
    expect(calculatePressureTrend(1010, 1013)).toBe("falling");
    expect(calculatePressureTrend(1013, 1013.4)).toBe("steady");
    expect(calculatePressureTrend(1013, undefined)).toBe("steady");
  });

  it("categorizes UV index and dew point comfort", () => {
    expect(getUvCategory(1.5).label).toBe("Low");
    expect(getUvCategory(6.5).label).toBe("High");
    expect(getUvCategory(12).label).toBe("Extreme");
    expect(getDewPointComfort(8)).toBe("Dry & crisp");
    expect(getDewPointComfort(23)).toBe("Oppressive");
  });

  it("computes moon phase accurately near known new moon", () => {
    const newMoon = new Date(Date.UTC(2000, 0, 6, 18, 14, 0));
    const info = getMoonPhase(newMoon);
    expect(info.name).toBe("New Moon");
    expect(info.illuminationPct).toBe(0);
  });

  it("determines time-of-day band", () => {
    expect(getTimeOfDayBand("2026-06-01T06:00", "2026-06-01T06:00", "2026-06-01T18:00")).toBe(
      "dawn"
    );
    expect(getTimeOfDayBand("2026-06-01T12:00", "2026-06-01T06:00", "2026-06-01T18:00")).toBe(
      "day"
    );
    expect(getTimeOfDayBand("2026-06-01T17:45", "2026-06-01T06:00", "2026-06-01T18:00")).toBe(
      "dusk"
    );
    expect(getTimeOfDayBand("2026-06-01T23:00", "2026-06-01T06:00", "2026-06-01T18:00")).toBe(
      "night"
    );
  });

  it("formats durations, deltas, hour labels, and slugs", () => {
    expect(formatDuration(43_800)).toBe("12h 10m");
    expect(formatDaylightDelta(180)).toBe("+3m vs yesterday");
    expect(formatDaylightDelta(-120)).toBe("−2m vs yesterday");
    expect(formatHourLabel("2026-06-01T00:00")).toBe("12AM");
    expect(formatHourLabel("2026-06-01T15:00")).toBe("3PM");
    expect(formatHourLabel("2026-06-01T15:00", true)).toBe("Now");
    expect(slugifyLocation("São Paulo", "BR")).toBe("sao-paulo-br");
  });
});
