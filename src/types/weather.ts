export type TemperatureUnit = "C" | "F" | "K";
export type WindUnit = "kmh" | "mph" | "ms" | "kn" | "beaufort";
export type PrecipitationUnit = "mm" | "in";
export type PressureUnit = "hPa" | "inHg" | "mmHg";
export type DistanceUnit = "km" | "mi" | "nmi";

export type ThemeMode = "dynamic" | "light" | "dark";

export interface UnitPreferences {
  temperature: TemperatureUnit;
  wind: WindUnit;
  precipitation: PrecipitationUnit;
  pressure: PressureUnit;
  distance: DistanceUnit;
}

export interface Location {
  id: string;
  name: string;
  region?: string;
  country: string;
  countryCode?: string;
  lat: number;
  lon: number;
  timezone: string;
  elevation?: number;
  slug: string;
}

export type WeatherCategory =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "freezing-rain"
  | "snow"
  | "thunderstorm";

export interface WeatherCondition {
  code: number;
  label: string;
  category: WeatherCategory;
  isDay: boolean;
}

export type PressureTrend = "rising" | "steady" | "falling";

export interface CurrentWeather {
  time: string;
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  dewPointC: number;
  precipitationMm: number;
  rainMm: number;
  cloudCoverPct: number;
  pressureHpa: number;
  pressureTrend: PressureTrend;
  windSpeedKmh: number;
  windGustKmh: number;
  windDirectionDeg: number;
  visibilityKm: number;
  uvIndex: number;
  condition: WeatherCondition;
}

export interface HourlyPoint {
  time: string;
  temperatureC: number;
  feelsLikeC: number;
  humidityPct: number;
  dewPointC: number;
  precipitationProbabilityPct: number;
  precipitationMm: number;
  cloudCoverPct: number;
  pressureHpa: number;
  windSpeedKmh: number;
  windGustKmh: number;
  windDirectionDeg: number;
  visibilityKm: number;
  uvIndex: number;
  condition: WeatherCondition;
}

export interface DailyForecast {
  date: string;
  tempMinC: number;
  tempMaxC: number;
  feelsLikeMinC: number;
  feelsLikeMaxC: number;
  precipitationMm: number;
  precipitationProbabilityPct: number;
  windSpeedMaxKmh: number;
  windGustMaxKmh: number;
  windDirectionDominantDeg: number;
  uvIndexMax: number;
  sunrise: string;
  sunset: string;
  daylightDurationSec: number;
  daylightDeltaSec: number;
  condition: WeatherCondition;
}

export interface WeatherAlert {
  id: string;
  title: string;
  severity: "minor" | "moderate" | "severe" | "extreme";
  description: string;
  onset: string;
  expires: string;
  source: string;
}

export interface WeatherBundle {
  location: Location;
  current: CurrentWeather;
  hourly: HourlyPoint[];
  daily: DailyForecast[];
  alerts: WeatherAlert[];
  provider: "open-meteo" | "weatherapi-proxy";
  fetchedAt: string;
}
