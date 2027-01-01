/**
 * Normalized current-weather endpoint for 9Router AI Agents.
 *
 * Works in:
 *   - Vite dev & preview servers (mounted via middleware in vite.config.ts)
 *   - Vercel Edge Functions / Cloudflare Workers / any Web Standard Fetch runtime
 *
 * Query parameters:
 *   city=<name>             - City/location query (geocoded via Open-Meteo)
 *   lat=<number>&lon=<num>  - Direct coordinates (takes precedence when both given)
 *   units=metric|imperial   - Output unit system (default: metric)
 *
 * Optional environment variables:
 *   VITE_OPEN_METEO_API_URL        (default: https://api.open-meteo.com/v1)
 *   VITE_OPEN_METEO_GEOCODING_URL  (default: https://geocoding-api.open-meteo.com/v1)
 */

export const config = {
  runtime: "edge",
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_RATE_BUCKETS = 1_000;
const REQUEST_TIMEOUT_MS = 10_000;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const COMPASS_DIRS = [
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

const WMO_CODES: Record<number, { label: string; category: string }> = {
  0: { label: "Clear sky", category: "clear" },
  1: { label: "Mainly clear", category: "clear" },
  2: { label: "Partly cloudy", category: "partly-cloudy" },
  3: { label: "Overcast", category: "cloudy" },
  45: { label: "Fog", category: "fog" },
  48: { label: "Rime fog", category: "fog" },
  51: { label: "Light drizzle", category: "drizzle" },
  53: { label: "Drizzle", category: "drizzle" },
  55: { label: "Dense drizzle", category: "drizzle" },
  56: { label: "Freezing drizzle", category: "freezing-rain" },
  57: { label: "Heavy freezing drizzle", category: "freezing-rain" },
  61: { label: "Light rain", category: "rain" },
  63: { label: "Rain", category: "rain" },
  65: { label: "Heavy rain", category: "rain" },
  66: { label: "Light freezing rain", category: "freezing-rain" },
  67: { label: "Heavy freezing rain", category: "freezing-rain" },
  71: { label: "Light snow", category: "snow" },
  73: { label: "Snow", category: "snow" },
  75: { label: "Heavy snow", category: "snow" },
  77: { label: "Snow grains", category: "snow" },
  80: { label: "Light showers", category: "rain" },
  81: { label: "Rain showers", category: "rain" },
  82: { label: "Violent showers", category: "rain" },
  85: { label: "Snow showers", category: "snow" },
  86: { label: "Heavy snow showers", category: "snow" },
  95: { label: "Thunderstorm", category: "thunderstorm" },
  96: { label: "Thunderstorm with hail", category: "thunderstorm" },
  99: { label: "Severe thunderstorm", category: "thunderstorm" },
};

function getEnv(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name];
}

function checkRateLimit(clientKey: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  if (ipBuckets.size > MAX_RATE_BUCKETS) {
    for (const [key, entry] of ipBuckets.entries()) {
      if (now >= entry.resetAt) {
        ipBuckets.delete(key);
      }
    }
  }
  const entry = ipBuckets.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS;
    ipBuckets.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - entry.count, resetAt: entry.resetAt };
}

function jsonResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function degreesToCompass(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_DIRS[Math.round(normalized / 22.5) % 16] ?? "N";
}

function slugify(name: string, countryCode?: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return countryCode ? `${base}-${countryCode.toLowerCase()}` : base || "location";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function num(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

interface ResolvedLocation {
  name: string;
  region?: string;
  country: string;
  countryCode?: string;
  lat: number;
  lon: number;
  timezone: string;
  elevationM?: number;
  slug: string;
}

interface GeocodingPayload {
  results?: Array<{
    name?: string;
    admin1?: string;
    country?: string;
    country_code?: string;
    latitude?: number;
    longitude?: number;
    timezone?: string;
    elevation?: number;
  }>;
}

interface OpenMeteoForecastPayload {
  timezone?: string;
  elevation?: number;
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    cloud_cover?: number;
    pressure_msl?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    wind_gusts_10m?: number;
  };
  hourly?: {
    time?: string[];
    dew_point_2m?: number[];
    visibility?: number[];
    uv_index?: number[];
  };
  daily?: {
    time?: string[];
    temperature_2m_min?: number[];
    temperature_2m_max?: number[];
    precipitation_probability_max?: number[];
    uv_index_max?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

function buildAppUrl(loc: ResolvedLocation): string {
  const params = new URLSearchParams({
    lat: loc.lat.toFixed(3),
    lon: loc.lon.toFixed(3),
    name: loc.name,
  });
  if (loc.region) params.set("region", loc.region);
  if (loc.country) params.set("country", loc.country);
  if (loc.countryCode) params.set("cc", loc.countryCode);
  return `/weather/${encodeURIComponent(loc.slug)}?${params.toString()}`;
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("cf-connecting-ip") ??
    "anonymous";
  const rate = checkRateLimit(clientIp);
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1000)),
  };

  if (!rate.allowed) {
    return jsonResponse({ error: "Rate limit exceeded" }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))),
      ...rateHeaders,
    });
  }

  const url = new URL(request.url);
  const city = url.searchParams.get("city")?.trim() ?? "";
  const hasCoords = url.searchParams.has("lat") || url.searchParams.has("lon");
  const unitsParam = url.searchParams.get("units")?.toLowerCase() === "imperial" ? "imperial" : "metric";

  const openMeteoBase = (
    getEnv("OPEN_METEO_API_URL") ||
    getEnv("VITE_OPEN_METEO_API_URL") ||
    "https://api.open-meteo.com/v1"
  ).replace(/\/+$/, "");
  const geocodingBase = (
    getEnv("OPEN_METEO_GEOCODING_URL") ||
    getEnv("VITE_OPEN_METEO_GEOCODING_URL") ||
    "https://geocoding-api.open-meteo.com/v1"
  ).replace(/\/+$/, "");

  let location: ResolvedLocation;

  if (hasCoords) {
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      return jsonResponse({ error: "Invalid lat/lon coordinates" }, 400, rateHeaders);
    }
    const label = city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    location = {
      name: label,
      country: "",
      lat,
      lon,
      timezone: "auto",
      slug: city ? slugify(city) : `coord-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    };
  } else if (city) {
    const geoParams = new URLSearchParams({
      name: city,
      count: "1",
      language: "en",
      format: "json",
    });
    try {
      const geoRaw = (await fetchJson(`${geocodingBase}/search?${geoParams}`)) as GeocodingPayload;
      const first = geoRaw.results?.[0];
      if (!first || typeof first.latitude !== "number" || typeof first.longitude !== "number") {
        return jsonResponse({ error: `Location not found for "${city}"` }, 404, rateHeaders);
      }
      const resolvedName = first.name || city;
      location = {
        name: resolvedName,
        region: first.admin1,
        country: first.country || first.country_code || "",
        countryCode: first.country_code,
        lat: first.latitude,
        lon: first.longitude,
        timezone: first.timezone || "auto",
        elevationM: typeof first.elevation === "number" ? first.elevation : undefined,
        slug: slugify(resolvedName, first.country_code),
      };
    } catch {
      return jsonResponse({ error: "Geocoding upstream unavailable" }, 502, rateHeaders);
    }
  } else {
    return jsonResponse(
      { error: "Provide either city=<name> or lat=<number>&lon=<number>" },
      400,
      rateHeaders
    );
  }

  const forecastParams = new URLSearchParams({
    latitude: location.lat.toFixed(4),
    longitude: location.lon.toFixed(4),
    timezone: "auto",
    forecast_days: "1",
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
    hourly: ["dew_point_2m", "visibility", "uv_index"].join(","),
    daily: [
      "temperature_2m_min",
      "temperature_2m_max",
      "precipitation_probability_max",
      "uv_index_max",
      "sunrise",
      "sunset",
    ].join(","),
  });

  let raw: OpenMeteoForecastPayload;
  try {
    raw = (await fetchJson(`${openMeteoBase}/forecast?${forecastParams}`)) as OpenMeteoForecastPayload;
  } catch {
    return jsonResponse({ error: "Weather upstream unavailable" }, 502, rateHeaders);
  }

  if (!raw?.current) {
    return jsonResponse({ error: "Invalid weather payload from upstream" }, 502, rateHeaders);
  }

  const cur = raw.current;
  const curTime = cur.time ?? new Date().toISOString().slice(0, 16);
  const hourPrefix = curTime.slice(0, 13);
  const hourlyTimes = raw.hourly?.time ?? [];
  const hourIdx = Math.max(
    0,
    hourlyTimes.findIndex((t) => t.startsWith(hourPrefix))
  );

  const isImperial = unitsParam === "imperial";
  const convertTemp = (c: number) => (isImperial ? round1((c * 9) / 5 + 32) : round1(c));
  const convertWind = (kmh: number) => (isImperial ? round1(kmh * 0.621371) : round1(kmh));
  const convertPrecip = (mm: number) => (isImperial ? round2(mm / 25.4) : round1(mm));
  const convertPressure = (hpa: number) => (isImperial ? round2(hpa * 0.029529983) : Math.round(hpa));
  const convertDist = (km: number) => (isImperial ? round1(km * 0.621371) : round1(km));

  const code = num(cur.weather_code);
  const isDay = cur.is_day === 1;
  const wmo = WMO_CODES[code] ?? { label: "Variable clouds", category: "partly-cloudy" };
  const tempC = num(cur.temperature_2m);
  const feelsC = num(cur.apparent_temperature, tempC);
  const windDirDeg = num(cur.wind_direction_10m);
  const windCompass = degreesToCompass(windDirDeg);
  const visibilityKm = num(raw.hourly?.visibility?.[hourIdx], 10_000) / 1000;
  const dewPointC = num(raw.hourly?.dew_point_2m?.[hourIdx], tempC - 4);
  const uvIndex = round1(num(raw.hourly?.uv_index?.[hourIdx], 0));

  const unitLabels = isImperial
    ? { system: "imperial", temperature: "°F", wind: "mph", precipitation: "in", pressure: "inHg", distance: "mi" }
    : { system: "metric", temperature: "°C", wind: "km/h", precipitation: "mm", pressure: "hPa", distance: "km" };

  const resolvedLocation: ResolvedLocation = {
    ...location,
    timezone: raw.timezone || location.timezone,
    elevationM: typeof raw.elevation === "number" ? raw.elevation : location.elevationM,
  };

  const currentPayload = {
    time: curTime,
    condition: { code, label: wmo.label, category: wmo.category, isDay },
    temperature: convertTemp(tempC),
    feelsLike: convertTemp(feelsC),
    humidityPct: Math.round(num(cur.relative_humidity_2m)),
    dewPoint: convertTemp(dewPointC),
    precipitation: convertPrecip(num(cur.precipitation)),
    rain: convertPrecip(num(cur.rain)),
    cloudCoverPct: Math.round(num(cur.cloud_cover)),
    pressure: convertPressure(num(cur.pressure_msl, 1013)),
    windSpeed: convertWind(num(cur.wind_speed_10m)),
    windGust: convertWind(num(cur.wind_gusts_10m, num(cur.wind_speed_10m))),
    windDirectionDeg: Math.round(windDirDeg),
    windDirectionCompass: windCompass,
    visibility: convertDist(visibilityKm),
    uvIndex,
  };

  const today = raw.daily?.time?.[0]
    ? {
        date: raw.daily.time[0],
        tempMin: convertTemp(num(raw.daily.temperature_2m_min?.[0])),
        tempMax: convertTemp(num(raw.daily.temperature_2m_max?.[0])),
        precipitationProbabilityPct: Math.round(num(raw.daily.precipitation_probability_max?.[0])),
        uvIndexMax: round1(num(raw.daily.uv_index_max?.[0])),
        sunrise: raw.daily.sunrise?.[0] ?? null,
        sunset: raw.daily.sunset?.[0] ?? null,
      }
    : null;

  const placeLabel = [resolvedLocation.name, resolvedLocation.country].filter(Boolean).join(", ");
  const summary = `${placeLabel}: ${wmo.label}, ${currentPayload.temperature}${unitLabels.temperature} (feels like ${currentPayload.feelsLike}${unitLabels.temperature}), humidity ${currentPayload.humidityPct}%, wind ${currentPayload.windSpeed} ${unitLabels.wind} ${windCompass} (gusts ${currentPayload.windGust} ${unitLabels.wind}), pressure ${currentPayload.pressure} ${unitLabels.pressure}, precipitation ${currentPayload.precipitation} ${unitLabels.precipitation}.`;

  return jsonResponse(
    {
      location: {
        name: resolvedLocation.name,
        region: resolvedLocation.region ?? null,
        country: resolvedLocation.country,
        countryCode: resolvedLocation.countryCode ?? null,
        lat: round2(resolvedLocation.lat),
        lon: round2(resolvedLocation.lon),
        timezone: resolvedLocation.timezone,
        elevationM: resolvedLocation.elevationM ?? null,
      },
      current: currentPayload,
      today,
      units: unitLabels,
      summary,
      appUrl: buildAppUrl(resolvedLocation),
      provider: "open-meteo",
      fetchedAt: new Date().toISOString(),
    },
    200,
    {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      ...rateHeaders,
    }
  );
}
