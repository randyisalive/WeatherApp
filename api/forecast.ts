/**
 * Server-side weather forecast endpoint.
 * Fetches full Open-Meteo telemetry (14-day daily + 48h hourly + 4h past)
 * with in-memory TTL caching, rate limiting, timeouts, and automatic
 * server-side failover to WeatherAPI when WEATHERAPI_KEY is configured.
 *
 * Query parameters:
 *   lat (or latitude)   - Latitude (-90 to 90)
 *   lon (or longitude)  - Longitude (-180 to 180)
 *
 * Optional server-side environment variables:
 *   OPEN_METEO_API_URL  (falls back to VITE_OPEN_METEO_API_URL, then https://api.open-meteo.com/v1)
 *   WEATHERAPI_KEY      (enables automatic server-side failover to WeatherAPI.com)
 */

export const config = {
  runtime: "edge",
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_RATE_BUCKETS = 1_000;
const REQUEST_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 500;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

interface RateBucket {
  count: number;
  resetAt: number;
}

interface ForecastCacheEntry {
  provider: "open-meteo" | "weatherapi";
  data: unknown;
  expiresAt: number;
}

const ipBuckets = new Map<string, RateBucket>();
const forecastCache = new Map<string, ForecastCacheEntry>();

function pruneRateBuckets(now: number): void {
  if (ipBuckets.size <= MAX_RATE_BUCKETS) return;
  for (const [key, entry] of ipBuckets.entries()) {
    if (now >= entry.resetAt) {
      ipBuckets.delete(key);
    }
  }
}

function pruneCache(now: number): void {
  if (forecastCache.size < MAX_CACHE_ENTRIES) return;
  for (const [key, entry] of forecastCache.entries()) {
    if (now >= entry.expiresAt) {
      forecastCache.delete(key);
    }
  }
  while (forecastCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = forecastCache.keys().next().value;
    if (oldestKey === undefined) break;
    forecastCache.delete(oldestKey);
  }
}

function checkRateLimit(clientKey: string): { allowed: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  pruneRateBuckets(now);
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

function getEnv(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name];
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

async function fetchJsonWithTimeout(url: string): Promise<unknown> {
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

function isValidOpenMeteoPayload(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return Boolean(obj.current && obj.hourly && obj.daily);
}

function isValidWeatherApiPayload(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const obj = raw as Record<string, unknown>;
  return Boolean(obj.current);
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
  const latRaw = url.searchParams.get("lat") ?? url.searchParams.get("latitude");
  const lonRaw = url.searchParams.get("lon") ?? url.searchParams.get("longitude");
  const lat = latRaw !== null ? Number(latRaw) : Number.NaN;
  const lon = lonRaw !== null ? Number(lonRaw) : Number.NaN;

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

  const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const now = Date.now();
  const cached = forecastCache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return jsonResponse(
      { provider: cached.provider, data: cached.data },
      200,
      {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "X-Cache": "HIT",
        "X-Weather-Provider": cached.provider,
        ...rateHeaders,
      }
    );
  }

  const openMeteoBase = (
    getEnv("OPEN_METEO_API_URL") ||
    getEnv("VITE_OPEN_METEO_API_URL") ||
    "https://api.open-meteo.com/v1"
  ).replace(/\/+$/, "");

  const openMeteoParams = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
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

  try {
    const raw = await fetchJsonWithTimeout(`${openMeteoBase}/forecast?${openMeteoParams}`);
    if (!isValidOpenMeteoPayload(raw)) {
      throw new Error("Invalid Open-Meteo payload");
    }
    pruneCache(Date.now());
    forecastCache.set(cacheKey, {
      provider: "open-meteo",
      data: raw,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return jsonResponse(
      { provider: "open-meteo", data: raw },
      200,
      {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "X-Cache": "MISS",
        "X-Weather-Provider": "open-meteo",
        ...rateHeaders,
      }
    );
  } catch {
    const weatherApiKey = getEnv("WEATHERAPI_KEY")?.trim();
    if (weatherApiKey) {
      try {
        const roundedLat = lat.toFixed(2);
        const roundedLon = lon.toFixed(2);
        const fallbackUrl = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(
          weatherApiKey
        )}&q=${roundedLat},${roundedLon}&days=3&aqi=no&alerts=no`;
        const fallbackRaw = await fetchJsonWithTimeout(fallbackUrl);
        if (!isValidWeatherApiPayload(fallbackRaw)) {
          throw new Error("Invalid WeatherAPI payload");
        }
        pruneCache(Date.now());
        forecastCache.set(cacheKey, {
          provider: "weatherapi",
          data: fallbackRaw,
          expiresAt: Date.now() + CACHE_TTL_MS,
        });
        return jsonResponse(
          { provider: "weatherapi", data: fallbackRaw },
          200,
          {
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
            "X-Cache": "MISS",
            "X-Weather-Provider": "weatherapi",
            ...rateHeaders,
          }
        );
      } catch {
        // Fall through to 502 below
      }
    }

    return jsonResponse(
      { error: "Weather upstream unavailable" },
      502,
      {
        "Cache-Control": "no-store",
        ...rateHeaders,
      }
    );
  }
}
