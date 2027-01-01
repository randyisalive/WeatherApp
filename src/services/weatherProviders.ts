import type {
  CurrentWeather,
  DailyForecast,
  HourlyPoint,
  Location,
  WeatherBundle,
} from "../types/weather";
import { calculatePressureTrend } from "../lib/weatherMath";
import { mapWeatherApiCode, mapWmoCode } from "../lib/wmo";

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "") || "";
const USE_DIRECT_FETCH =
  (import.meta.env.VITE_DIRECT_FETCH as string | undefined)?.trim() === "true";
const OPEN_METEO_BASE =
  (import.meta.env.VITE_OPEN_METEO_API_URL as string | undefined) || "https://api.open-meteo.com/v1";
const WEATHER_PROXY_URL = import.meta.env.VITE_WEATHER_PROXY_URL as string | undefined;

const REQUEST_TIMEOUT_MS = 10_000;

export class WeatherProviderError extends Error {
  readonly provider: string;
  readonly status?: number;

  constructor(message: string, provider: string, status?: number) {
    super(message);
    this.name = "WeatherProviderError";
    this.provider = provider;
    this.status = status;
  }
}

async function fetchJsonWithTimeout(url: string, provider: string): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new WeatherProviderError(
        `Provider returned HTTP ${response.status}`,
        provider,
        response.status
      );
    }
    return await response.json();
  } catch (err) {
    if (err instanceof WeatherProviderError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new WeatherProviderError("Request timed out", provider);
    }
    throw new WeatherProviderError(
      err instanceof Error ? err.message : "Network error",
      provider
    );
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

interface OpenMeteoResponse {
  timezone?: string;
  elevation?: number;
  current?: {
    time: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    is_day: number;
    precipitation: number;
    rain: number;
    weather_code: number;
    cloud_cover: number;
    pressure_msl: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    wind_gusts_10m: number;
  };
  hourly?: {
    time: string[];
    temperature_2m: number[];
    apparent_temperature: number[];
    relative_humidity_2m: number[];
    dew_point_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    pressure_msl: number[];
    cloud_cover: number[];
    visibility: number[];
    wind_speed_10m: number[];
    wind_direction_10m: number[];
    wind_gusts_10m: number[];
    uv_index: number[];
    is_day: number[];
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    apparent_temperature_max: number[];
    apparent_temperature_min: number[];
    sunrise: string[];
    sunset: string[];
    daylight_duration: number[];
    uv_index_max: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
    wind_gusts_10m_max: number[];
    wind_direction_10m_dominant: number[];
  };
}

function isOpenMeteoResponse(raw: unknown): raw is OpenMeteoResponse {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return Boolean(obj.current && obj.hourly && obj.daily);
}

function num(value: number | undefined, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function findCurrentHourIndex(times: string[], currentTime: string): number {
  const hourPrefix = currentTime.slice(0, 13);
  const idx = times.findIndex((t) => t.startsWith(hourPrefix));
  return idx >= 0 ? idx : 0;
}

function normalizeOpenMeteo(raw: OpenMeteoResponse, location: Location): WeatherBundle {
  const cur = raw.current!;
  const hourlyRaw = raw.hourly!;
  const dailyRaw = raw.daily!;

  const currentIdx = findCurrentHourIndex(hourlyRaw.time, cur.time);

  const hourly: HourlyPoint[] = hourlyRaw.time.slice(currentIdx, currentIdx + 48).map((time, offset) => {
    const i = currentIdx + offset;
    const isDay = (hourlyRaw.is_day[i] ?? cur.is_day) === 1;
    return {
      time,
      temperatureC: num(hourlyRaw.temperature_2m[i], cur.temperature_2m),
      feelsLikeC: num(hourlyRaw.apparent_temperature[i], cur.apparent_temperature),
      humidityPct: num(hourlyRaw.relative_humidity_2m[i], cur.relative_humidity_2m),
      dewPointC: num(hourlyRaw.dew_point_2m[i], cur.temperature_2m - 4),
      precipitationProbabilityPct: num(hourlyRaw.precipitation_probability[i], 0),
      precipitationMm: num(hourlyRaw.precipitation[i], 0),
      cloudCoverPct: num(hourlyRaw.cloud_cover[i], cur.cloud_cover),
      pressureHpa: num(hourlyRaw.pressure_msl[i], cur.pressure_msl),
      windSpeedKmh: num(hourlyRaw.wind_speed_10m[i], cur.wind_speed_10m),
      windGustKmh: num(hourlyRaw.wind_gusts_10m[i], cur.wind_gusts_10m),
      windDirectionDeg: num(hourlyRaw.wind_direction_10m[i], cur.wind_direction_10m),
      visibilityKm: num(hourlyRaw.visibility[i], 10_000) / 1000,
      uvIndex: num(hourlyRaw.uv_index[i], 0),
      condition: mapWmoCode(num(hourlyRaw.weather_code[i], cur.weather_code), isDay),
    };
  });

  const threeHoursAgoIdx = Math.max(0, currentIdx - 3);
  const threeHoursAgoPressure = hourlyRaw.pressure_msl[threeHoursAgoIdx];

  const current: CurrentWeather = {
    time: cur.time,
    temperatureC: num(cur.temperature_2m),
    feelsLikeC: num(cur.apparent_temperature, cur.temperature_2m),
    humidityPct: num(cur.relative_humidity_2m),
    dewPointC: num(hourlyRaw.dew_point_2m[currentIdx], cur.temperature_2m - 4),
    precipitationMm: num(cur.precipitation),
    rainMm: num(cur.rain),
    cloudCoverPct: num(cur.cloud_cover),
    pressureHpa: num(cur.pressure_msl, 1013),
    pressureTrend: calculatePressureTrend(num(cur.pressure_msl, 1013), threeHoursAgoPressure),
    windSpeedKmh: num(cur.wind_speed_10m),
    windGustKmh: num(cur.wind_gusts_10m, cur.wind_speed_10m),
    windDirectionDeg: num(cur.wind_direction_10m),
    visibilityKm: num(hourlyRaw.visibility[currentIdx], 10_000) / 1000,
    uvIndex: num(hourlyRaw.uv_index[currentIdx], 0),
    condition: mapWmoCode(num(cur.weather_code), cur.is_day === 1),
  };

  const daily: DailyForecast[] = dailyRaw.time.slice(0, 14).map((date, i) => {
    const daylightSec = num(dailyRaw.daylight_duration[i], 43_200);
    const prevDaylightSec = i > 0 ? num(dailyRaw.daylight_duration[i - 1], daylightSec) : daylightSec;
    return {
      date,
      tempMinC: num(dailyRaw.temperature_2m_min[i]),
      tempMaxC: num(dailyRaw.temperature_2m_max[i]),
      feelsLikeMinC: num(dailyRaw.apparent_temperature_min[i], dailyRaw.temperature_2m_min[i]),
      feelsLikeMaxC: num(dailyRaw.apparent_temperature_max[i], dailyRaw.temperature_2m_max[i]),
      precipitationMm: num(dailyRaw.precipitation_sum[i]),
      precipitationProbabilityPct: num(dailyRaw.precipitation_probability_max[i]),
      windSpeedMaxKmh: num(dailyRaw.wind_speed_10m_max[i]),
      windGustMaxKmh: num(dailyRaw.wind_gusts_10m_max[i]),
      windDirectionDominantDeg: num(dailyRaw.wind_direction_10m_dominant[i]),
      uvIndexMax: num(dailyRaw.uv_index_max[i]),
      sunrise: dailyRaw.sunrise[i] ?? `${date}T06:00`,
      sunset: dailyRaw.sunset[i] ?? `${date}T18:00`,
      daylightDurationSec: daylightSec,
      daylightDeltaSec: daylightSec - prevDaylightSec,
      condition: mapWmoCode(num(dailyRaw.weather_code[i]), true),
    };
  });

  return {
    location: {
      ...location,
      timezone: raw.timezone || location.timezone,
      elevation: typeof raw.elevation === "number" ? raw.elevation : location.elevation,
    },
    current,
    hourly,
    daily,
    alerts: [],
    provider: "open-meteo",
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchFromOpenMeteo(location: Location): Promise<WeatherBundle> {
  const params = new URLSearchParams({
    latitude: location.lat.toFixed(4),
    longitude: location.lon.toFixed(4),
    timezone: "auto",
    forecast_days: "14",
    past_hours: "4",
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "rain",
      "weather_code",
      "cloud_cover",
      "pressure_msl",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
    ].join(","),
    hourly: [
      "temperature_2m",
      "apparent_temperature",
      "relative_humidity_2m",
      "dew_point_2m",
      "precipitation_probability",
      "precipitation",
      "weather_code",
      "pressure_msl",
      "cloud_cover",
      "visibility",
      "wind_speed_10m",
      "wind_direction_10m",
      "wind_gusts_10m",
      "uv_index",
      "is_day",
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "apparent_temperature_max",
      "apparent_temperature_min",
      "sunrise",
      "sunset",
      "daylight_duration",
      "uv_index_max",
      "precipitation_sum",
      "precipitation_probability_max",
      "wind_speed_10m_max",
      "wind_gusts_10m_max",
      "wind_direction_10m_dominant",
    ].join(","),
  });

  const raw = await fetchJsonWithTimeout(`${OPEN_METEO_BASE}/forecast?${params}`, "open-meteo");
  if (!isOpenMeteoResponse(raw)) {
    throw new WeatherProviderError("Invalid Open-Meteo response payload", "open-meteo");
  }
  return normalizeOpenMeteo(raw, location);
}

interface WeatherApiProxyResponse {
  location?: { name: string; region: string; country: string; tz_id: string; localtime: string };
  current?: {
    temp_c: number;
    feelslike_c: number;
    humidity: number;
    dewpoint_c?: number;
    precip_mm: number;
    cloud: number;
    pressure_mb: number;
    wind_kph: number;
    gust_kph: number;
    wind_degree: number;
    vis_km: number;
    uv: number;
    is_day: number;
    condition: { text: string; code: number };
  };
  forecast?: {
    forecastday: Array<{
      date: string;
      day: {
        maxtemp_c: number;
        mintemp_c: number;
        totalprecip_mm: number;
        daily_chance_of_rain: number;
        maxwind_kph: number;
        uv: number;
        condition: { text: string; code: number };
      };
      hour: Array<{
        time: string;
        temp_c: number;
        feelslike_c: number;
        humidity: number;
        dewpoint_c?: number;
        chance_of_rain: number;
        precip_mm: number;
        cloud: number;
        pressure_mb: number;
        wind_kph: number;
        gust_kph: number;
        wind_degree: number;
        vis_km: number;
        uv: number;
        is_day: number;
        condition: { text: string; code: number };
      }>;
    }>;
  };
}

function normalizeWeatherApi(raw: WeatherApiProxyResponse, location: Location): WeatherBundle {
  const cur = raw.current!;
  const toIso = (s: string) => s.replace(" ", "T");

  const hourly: HourlyPoint[] = (raw.forecast?.forecastday ?? [])
    .flatMap((d) => d.hour)
    .slice(0, 48)
    .map((h) => ({
      time: toIso(h.time),
      temperatureC: h.temp_c,
      feelsLikeC: h.feelslike_c,
      humidityPct: h.humidity,
      dewPointC: h.dewpoint_c ?? h.temp_c - 4,
      precipitationProbabilityPct: h.chance_of_rain,
      precipitationMm: h.precip_mm,
      cloudCoverPct: h.cloud,
      pressureHpa: h.pressure_mb,
      windSpeedKmh: h.wind_kph,
      windGustKmh: h.gust_kph,
      windDirectionDeg: h.wind_degree,
      visibilityKm: h.vis_km,
      uvIndex: h.uv,
      condition: mapWeatherApiCode(h.condition.code, h.condition.text, h.is_day === 1),
    }));

  const daily: DailyForecast[] = (raw.forecast?.forecastday ?? []).map((d) => ({
    date: d.date,
    tempMinC: d.day.mintemp_c,
    tempMaxC: d.day.maxtemp_c,
    feelsLikeMinC: d.day.mintemp_c,
    feelsLikeMaxC: d.day.maxtemp_c,
    precipitationMm: d.day.totalprecip_mm,
    precipitationProbabilityPct: d.day.daily_chance_of_rain,
    windSpeedMaxKmh: d.day.maxwind_kph,
    windGustMaxKmh: d.day.maxwind_kph,
    windDirectionDominantDeg: cur.wind_degree,
    uvIndexMax: d.day.uv,
    sunrise: `${d.date}T06:00`,
    sunset: `${d.date}T18:00`,
    daylightDurationSec: 43_200,
    daylightDeltaSec: 0,
    condition: mapWeatherApiCode(d.day.condition.code, d.day.condition.text, true),
  }));

  return {
    location: {
      ...location,
      timezone: raw.location?.tz_id || location.timezone,
    },
    current: {
      time: raw.location?.localtime ? toIso(raw.location.localtime) : new Date().toISOString().slice(0, 16),
      temperatureC: cur.temp_c,
      feelsLikeC: cur.feelslike_c,
      humidityPct: cur.humidity,
      dewPointC: cur.dewpoint_c ?? cur.temp_c - 4,
      precipitationMm: cur.precip_mm,
      rainMm: cur.precip_mm,
      cloudCoverPct: cur.cloud,
      pressureHpa: cur.pressure_mb,
      pressureTrend: "steady",
      windSpeedKmh: cur.wind_kph,
      windGustKmh: cur.gust_kph,
      windDirectionDeg: cur.wind_degree,
      visibilityKm: cur.vis_km,
      uvIndex: cur.uv,
      condition: mapWeatherApiCode(cur.condition.code, cur.condition.text, cur.is_day === 1),
    },
    hourly,
    daily,
    alerts: [],
    provider: "weatherapi-proxy",
    fetchedAt: new Date().toISOString(),
  };
}

async function fetchFromWeatherApiProxy(location: Location): Promise<WeatherBundle> {
  if (!WEATHER_PROXY_URL) {
    throw new WeatherProviderError("No fallback proxy URL configured", "weatherapi-proxy");
  }
  const params = new URLSearchParams({
    provider: "weatherapi",
    lat: location.lat.toFixed(2),
    lon: location.lon.toFixed(2),
  });
  const raw = (await fetchJsonWithTimeout(
    `${WEATHER_PROXY_URL}?${params}`,
    "weatherapi-proxy"
  )) as WeatherApiProxyResponse;
  if (!raw?.current) {
    throw new WeatherProviderError("Invalid fallback proxy payload", "weatherapi-proxy");
  }
  return normalizeWeatherApi(raw, location);
}

async function fetchFromServerForecast(location: Location): Promise<WeatherBundle> {
  const params = new URLSearchParams({
    lat: location.lat.toFixed(4),
    lon: location.lon.toFixed(4),
  });
  const raw = await fetchJsonWithTimeout(`${API_BASE}/api/forecast?${params}`, "server-forecast");

  if (raw && typeof raw === "object" && "provider" in raw && "data" in raw) {
    const envelope = raw as { provider?: unknown; data?: unknown };
    if (envelope.provider === "open-meteo" && isOpenMeteoResponse(envelope.data)) {
      return normalizeOpenMeteo(envelope.data, location);
    }
    if (
      envelope.provider === "weatherapi" &&
      envelope.data &&
      typeof envelope.data === "object" &&
      "current" in envelope.data
    ) {
      return normalizeWeatherApi(envelope.data as WeatherApiProxyResponse, location);
    }
  }

  if (isOpenMeteoResponse(raw)) {
    return normalizeOpenMeteo(raw, location);
  }

  throw new WeatherProviderError("Invalid server forecast payload", "server-forecast");
}

/**
 * Unified multi-provider adapter: uses the server-side /api/forecast endpoint by default
 * (with server-side caching and failover). Set VITE_DIRECT_FETCH=true for static-only
 * client-side fetching directly from Open-Meteo.
 */
export async function fetchWeatherBundle(location: Location): Promise<WeatherBundle> {
  if (!USE_DIRECT_FETCH) {
    try {
      return await fetchFromServerForecast(location);
    } catch (primaryErr) {
      if (WEATHER_PROXY_URL) {
        return await fetchFromWeatherApiProxy(location);
      }
      throw primaryErr;
    }
  }

  try {
    return await fetchFromOpenMeteo(location);
  } catch (primaryErr) {
    if (WEATHER_PROXY_URL) {
      return await fetchFromWeatherApiProxy(location);
    }
    throw primaryErr;
  }
}
