import type {
  DistanceUnit,
  PrecipitationUnit,
  PressureUnit,
  TemperatureUnit,
  UnitPreferences,
  WindUnit,
} from "../types/weather";

export const DEFAULT_UNITS: UnitPreferences = {
  temperature: "C",
  wind: "kmh",
  precipitation: "mm",
  pressure: "hPa",
  distance: "km",
};

export const IMPERIAL_UNITS: UnitPreferences = {
  temperature: "F",
  wind: "mph",
  precipitation: "in",
  pressure: "inHg",
  distance: "mi",
};

export function convertTemperature(valueC: number, unit: TemperatureUnit): number {
  switch (unit) {
    case "F":
      return (valueC * 9) / 5 + 32;
    case "K":
      return valueC + 273.15;
    default:
      return valueC;
  }
}

export function formatTemperature(
  valueC: number,
  unit: TemperatureUnit,
  options?: { decimals?: number; includeSymbol?: boolean }
): string {
  const decimals = options?.decimals ?? 0;
  const includeSymbol = options?.includeSymbol ?? true;
  const converted = convertTemperature(valueC, unit);
  const rounded = converted.toFixed(decimals);
  if (!includeSymbol) return rounded;
  return unit === "K" ? `${rounded} K` : `${rounded}°${unit}`;
}

export function kmhToBeaufort(kmh: number): number {
  const thresholds = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
  for (let i = 0; i < thresholds.length; i += 1) {
    const threshold = thresholds[i];
    if (threshold !== undefined && kmh <= threshold) return i;
  }
  return 12;
}

export function convertWind(valueKmh: number, unit: WindUnit): number {
  switch (unit) {
    case "mph":
      return valueKmh * 0.621371;
    case "ms":
      return valueKmh / 3.6;
    case "kn":
      return valueKmh * 0.539957;
    case "beaufort":
      return kmhToBeaufort(valueKmh);
    default:
      return valueKmh;
  }
}

export function windUnitLabel(unit: WindUnit): string {
  switch (unit) {
    case "kmh":
      return "km/h";
    case "mph":
      return "mph";
    case "ms":
      return "m/s";
    case "kn":
      return "kt";
    case "beaufort":
      return "Bft";
  }
}

export function formatWind(valueKmh: number, unit: WindUnit, decimals?: number): string {
  const converted = convertWind(valueKmh, unit);
  const precision = decimals ?? (unit === "beaufort" ? 0 : unit === "ms" ? 1 : 0);
  if (unit === "beaufort") return `Bft ${converted.toFixed(0)}`;
  return `${converted.toFixed(precision)} ${windUnitLabel(unit)}`;
}

export function convertPrecipitation(valueMm: number, unit: PrecipitationUnit): number {
  return unit === "in" ? valueMm / 25.4 : valueMm;
}

export function formatPrecipitation(valueMm: number, unit: PrecipitationUnit): string {
  const converted = convertPrecipitation(valueMm, unit);
  if (unit === "in") return `${converted.toFixed(2)} in`;
  return `${converted.toFixed(valueMm > 0 && valueMm < 1 ? 1 : valueMm >= 10 ? 0 : 1)} mm`;
}

export function convertPressure(valueHpa: number, unit: PressureUnit): number {
  switch (unit) {
    case "inHg":
      return valueHpa * 0.029529983;
    case "mmHg":
      return valueHpa * 0.75006156;
    default:
      return valueHpa;
  }
}

export function formatPressure(valueHpa: number, unit: PressureUnit): string {
  const converted = convertPressure(valueHpa, unit);
  switch (unit) {
    case "inHg":
      return `${converted.toFixed(2)} inHg`;
    case "mmHg":
      return `${converted.toFixed(0)} mmHg`;
    default:
      return `${converted.toFixed(0)} hPa`;
  }
}

export function convertDistance(valueKm: number, unit: DistanceUnit): number {
  switch (unit) {
    case "mi":
      return valueKm * 0.621371;
    case "nmi":
      return valueKm * 0.539957;
    default:
      return valueKm;
  }
}

export function formatDistance(valueKm: number, unit: DistanceUnit): string {
  const converted = convertDistance(valueKm, unit);
  const precision = converted >= 10 ? 0 : 1;
  return `${converted.toFixed(precision)} ${unit}`;
}

export function degreesToCompass(deg: number): string {
  const dirs = [
    "N",
    "NNE",
    "NE",
    "ENE",
    "E",
    "ESE",
    "SE",
    "SSE",
    "S",
    "SSW",
    "SW",
    "WSW",
    "W",
    "WNW",
    "NW",
    "NNW",
  ];
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.round(normalized / 22.5) % 16;
  return dirs[idx] ?? "N";
}

export function isValidUnitPreferences(raw: unknown): raw is UnitPreferences {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return (
    ["C", "F", "K"].includes(String(obj.temperature)) &&
    ["kmh", "mph", "ms", "kn", "beaufort"].includes(String(obj.wind)) &&
    ["mm", "in"].includes(String(obj.precipitation)) &&
    ["hPa", "inHg", "mmHg"].includes(String(obj.pressure)) &&
    ["km", "mi", "nmi"].includes(String(obj.distance))
  );
}
