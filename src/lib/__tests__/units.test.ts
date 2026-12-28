import { describe, expect, it } from "vitest";
import {
  convertDistance,
  convertPrecipitation,
  convertPressure,
  convertTemperature,
  convertWind,
  degreesToCompass,
  formatDistance,
  formatPrecipitation,
  formatPressure,
  formatTemperature,
  formatWind,
  isValidUnitPreferences,
  kmhToBeaufort,
} from "../units";

describe("unit conversion engine", () => {
  it("converts temperatures between C, F, and K", () => {
    expect(convertTemperature(0, "C")).toBe(0);
    expect(convertTemperature(0, "F")).toBe(32);
    expect(convertTemperature(100, "F")).toBe(212);
    expect(convertTemperature(0, "K")).toBeCloseTo(273.15, 2);
  });

  it("formats temperatures cleanly", () => {
    expect(formatTemperature(25.4, "C")).toBe("25°C");
    expect(formatTemperature(25, "F")).toBe("77°F");
    expect(formatTemperature(0, "K")).toBe("273 K");
  });

  it("converts wind speeds and Beaufort scale", () => {
    expect(convertWind(36, "ms")).toBeCloseTo(10, 2);
    expect(convertWind(100, "mph")).toBeCloseTo(62.137, 2);
    expect(convertWind(100, "kn")).toBeCloseTo(53.996, 2);
    expect(kmhToBeaufort(0)).toBe(0);
    expect(kmhToBeaufort(25)).toBe(4);
    expect(kmhToBeaufort(125)).toBe(12);
    expect(formatWind(20, "beaufort")).toBe("Bft 4");
  });

  it("converts precipitation, pressure, and distance", () => {
    expect(convertPrecipitation(25.4, "in")).toBeCloseTo(1, 3);
    expect(formatPrecipitation(25.4, "in")).toBe("1.00 in");
    expect(convertPressure(1013.25, "inHg")).toBeCloseTo(29.92, 2);
    expect(formatPressure(1013, "mmHg")).toBe("760 mmHg");
    expect(convertDistance(10, "mi")).toBeCloseTo(6.214, 2);
    expect(formatDistance(18.52, "nmi")).toBe("10 nmi");
  });

  it("maps compass bearings accurately", () => {
    expect(degreesToCompass(0)).toBe("N");
    expect(degreesToCompass(90)).toBe("E");
    expect(degreesToCompass(225)).toBe("SW");
    expect(degreesToCompass(360)).toBe("N");
    expect(degreesToCompass(-45)).toBe("NW");
  });

  it("validates unit preference objects", () => {
    expect(
      isValidUnitPreferences({
        temperature: "C",
        wind: "kmh",
        precipitation: "mm",
        pressure: "hPa",
        distance: "km",
      })
    ).toBe(true);
    expect(isValidUnitPreferences({ temperature: "X" })).toBe(false);
    expect(isValidUnitPreferences(null)).toBe(false);
  });
});
