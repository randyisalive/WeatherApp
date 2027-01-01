// server/index.ts
import http from "node:http";
import { stat, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzip } from "node:zlib";
import { promisify } from "node:util";

// api/health.ts
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function getEnv(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
function getUptimeSec() {
  const g = globalThis;
  return typeof g.process?.uptime === "function" ? Math.round(g.process.uptime()) : 0;
}
async function handler(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "GET, OPTIONS",
        ...CORS_HEADERS
      }
    });
  }
  const weatherApiKey = getEnv("WEATHERAPI_KEY")?.trim();
  const openWeatherKey = getEnv("OPENWEATHER_API_KEY")?.trim();
  const nineRouterBase = getEnv("NINEROUTER_BASE_URL")?.trim();
  return new Response(
    JSON.stringify({
      status: "ok",
      uptimeSec: getUptimeSec(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      providers: {
        openMeteo: true,
        weatherApi: Boolean(weatherApiKey),
        openWeather: Boolean(openWeatherKey),
        nineRouter: Boolean(nineRouterBase || true)
      }
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...CORS_HEADERS
      }
    }
  );
}

// api/forecast.ts
var RATE_LIMIT_WINDOW_MS = 6e4;
var RATE_LIMIT_MAX_REQUESTS = 60;
var MAX_RATE_BUCKETS = 1e3;
var REQUEST_TIMEOUT_MS = 1e4;
var CACHE_TTL_MS = 5 * 6e4;
var MAX_CACHE_ENTRIES = 500;
var CORS_HEADERS2 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
var ipBuckets = /* @__PURE__ */ new Map();
var forecastCache = /* @__PURE__ */ new Map();
function pruneRateBuckets(now) {
  if (ipBuckets.size <= MAX_RATE_BUCKETS)
    return;
  for (const [key, entry] of ipBuckets.entries()) {
    if (now >= entry.resetAt) {
      ipBuckets.delete(key);
    }
  }
}
function pruneCache(now) {
  if (forecastCache.size < MAX_CACHE_ENTRIES)
    return;
  for (const [key, entry] of forecastCache.entries()) {
    if (now >= entry.expiresAt) {
      forecastCache.delete(key);
    }
  }
  while (forecastCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = forecastCache.keys().next().value;
    if (oldestKey === void 0)
      break;
    forecastCache.delete(oldestKey);
  }
}
function checkRateLimit(clientKey) {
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
function getEnv2(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
function jsonResponse(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS2,
      ...extraHeaders
    }
  });
}
async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
function isValidOpenMeteoPayload(raw) {
  if (!raw || typeof raw !== "object")
    return false;
  const obj = raw;
  return Boolean(obj.current && obj.hourly && obj.daily);
}
function isValidWeatherApiPayload(raw) {
  if (!raw || typeof raw !== "object")
    return false;
  const obj = raw;
  return Boolean(obj.current);
}
async function handler2(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS2 });
  }
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit(clientIp);
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return jsonResponse({ error: "Rate limit exceeded" }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
      ...rateHeaders
    });
  }
  const url = new URL(request.url);
  const latRaw = url.searchParams.get("lat") ?? url.searchParams.get("latitude");
  const lonRaw = url.searchParams.get("lon") ?? url.searchParams.get("longitude");
  const lat = latRaw !== null ? Number(latRaw) : Number.NaN;
  const lon = lonRaw !== null ? Number(lonRaw) : Number.NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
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
        ...rateHeaders
      }
    );
  }
  const openMeteoBase = (getEnv2("OPEN_METEO_API_URL") || getEnv2("VITE_OPEN_METEO_API_URL") || "https://api.open-meteo.com/v1").replace(/\/+$/, "");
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
      "wind_gusts_10m"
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
      "is_day"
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
      "wind_direction_10m_dominant"
    ].join(",")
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
      expiresAt: Date.now() + CACHE_TTL_MS
    });
    return jsonResponse(
      { provider: "open-meteo", data: raw },
      200,
      {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        "X-Cache": "MISS",
        "X-Weather-Provider": "open-meteo",
        ...rateHeaders
      }
    );
  } catch {
    const weatherApiKey = getEnv2("WEATHERAPI_KEY")?.trim();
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
          expiresAt: Date.now() + CACHE_TTL_MS
        });
        return jsonResponse(
          { provider: "weatherapi", data: fallbackRaw },
          200,
          {
            "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
            "X-Cache": "MISS",
            "X-Weather-Provider": "weatherapi",
            ...rateHeaders
          }
        );
      } catch {
      }
    }
    return jsonResponse(
      { error: "Weather upstream unavailable" },
      502,
      {
        "Cache-Control": "no-store",
        ...rateHeaders
      }
    );
  }
}

// api/geocode.ts
var RATE_LIMIT_WINDOW_MS2 = 6e4;
var RATE_LIMIT_MAX_REQUESTS2 = 60;
var MAX_RATE_BUCKETS2 = 1e3;
var REQUEST_TIMEOUT_MS2 = 1e4;
var CACHE_TTL_MS2 = 60 * 6e4;
var MAX_CACHE_ENTRIES2 = 500;
var CORS_HEADERS3 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
var ipBuckets2 = /* @__PURE__ */ new Map();
var geocodeCache = /* @__PURE__ */ new Map();
function pruneRateBuckets2(now) {
  if (ipBuckets2.size <= MAX_RATE_BUCKETS2)
    return;
  for (const [key, entry] of ipBuckets2.entries()) {
    if (now >= entry.resetAt) {
      ipBuckets2.delete(key);
    }
  }
}
function pruneCache2(now) {
  if (geocodeCache.size < MAX_CACHE_ENTRIES2)
    return;
  for (const [key, entry] of geocodeCache.entries()) {
    if (now >= entry.expiresAt) {
      geocodeCache.delete(key);
    }
  }
  while (geocodeCache.size >= MAX_CACHE_ENTRIES2) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey === void 0)
      break;
    geocodeCache.delete(oldestKey);
  }
}
function checkRateLimit2(clientKey) {
  const now = Date.now();
  pruneRateBuckets2(now);
  const entry = ipBuckets2.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS2;
    ipBuckets2.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS2 - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS2) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS2 - entry.count, resetAt: entry.resetAt };
}
function getEnv3(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
function jsonResponse2(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS3,
      ...extraHeaders
    }
  });
}
async function handler3(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS3 });
  }
  if (request.method !== "GET") {
    return jsonResponse2({ error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit2(clientIp);
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS2),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return jsonResponse2({ error: "Rate limit exceeded" }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
      ...rateHeaders
    });
  }
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? url.searchParams.get("name") ?? "").trim();
  if (query.length < 2 || query.length > 100) {
    return jsonResponse2(
      { error: "Query parameter q must be between 2 and 100 characters" },
      400,
      rateHeaders
    );
  }
  const rawCount = Number(url.searchParams.get("count") ?? "8");
  const count = Number.isFinite(rawCount) ? Math.min(20, Math.max(1, Math.round(rawCount))) : 8;
  const language = (url.searchParams.get("language") ?? "en").trim() || "en";
  const cacheKey = `${query.toLowerCase()}:${count}:${language}`;
  const now = Date.now();
  const cached = geocodeCache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return jsonResponse2(
      { results: cached.results },
      200,
      {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Cache": "HIT",
        ...rateHeaders
      }
    );
  }
  const geocodingBase = (getEnv3("OPEN_METEO_GEOCODING_URL") || getEnv3("VITE_OPEN_METEO_GEOCODING_URL") || "https://geocoding-api.open-meteo.com/v1").replace(/\/+$/, "");
  const params = new URLSearchParams({
    name: query,
    count: String(count),
    language,
    format: "json"
  });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS2);
  try {
    const upstream = await fetch(`${geocodingBase}/search?${params}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!upstream.ok) {
      throw new Error(`Upstream HTTP ${upstream.status}`);
    }
    const payload = await upstream.json();
    const results = Array.isArray(payload?.results) ? payload.results : [];
    pruneCache2(Date.now());
    geocodeCache.set(cacheKey, {
      results,
      expiresAt: Date.now() + CACHE_TTL_MS2
    });
    return jsonResponse2(
      { results },
      200,
      {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Cache": "MISS",
        ...rateHeaders
      }
    );
  } catch {
    return jsonResponse2(
      { error: "Geocoding upstream unavailable" },
      502,
      {
        "Cache-Control": "no-store",
        ...rateHeaders
      }
    );
  } finally {
    clearTimeout(timer);
  }
}

// api/current-weather.ts
var RATE_LIMIT_WINDOW_MS3 = 6e4;
var RATE_LIMIT_MAX_REQUESTS3 = 60;
var MAX_RATE_BUCKETS3 = 1e3;
var REQUEST_TIMEOUT_MS3 = 1e4;
var ipBuckets3 = /* @__PURE__ */ new Map();
var CORS_HEADERS4 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
var COMPASS_DIRS = [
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
  "NNW"
];
var WMO_CODES = {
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
  99: { label: "Severe thunderstorm", category: "thunderstorm" }
};
function getEnv4(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
function checkRateLimit3(clientKey) {
  const now = Date.now();
  if (ipBuckets3.size > MAX_RATE_BUCKETS3) {
    for (const [key, entry2] of ipBuckets3.entries()) {
      if (now >= entry2.resetAt) {
        ipBuckets3.delete(key);
      }
    }
  }
  const entry = ipBuckets3.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS3;
    ipBuckets3.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS3 - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS3) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS3 - entry.count, resetAt: entry.resetAt };
}
function jsonResponse3(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...CORS_HEADERS4,
      ...extraHeaders
    }
  });
}
function degreesToCompass(deg) {
  const normalized = (deg % 360 + 360) % 360;
  return COMPASS_DIRS[Math.round(normalized / 22.5) % 16] ?? "N";
}
function slugify(name, countryCode) {
  const base = name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return countryCode ? `${base}-${countryCode.toLowerCase()}` : base || "location";
}
function round1(value) {
  return Math.round(value * 10) / 10;
}
function round2(value) {
  return Math.round(value * 100) / 100;
}
function num(value, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS3);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    if (!res.ok) {
      throw new Error(`Upstream HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
function buildAppUrl(loc) {
  const params = new URLSearchParams({
    lat: loc.lat.toFixed(3),
    lon: loc.lon.toFixed(3),
    name: loc.name
  });
  if (loc.region)
    params.set("region", loc.region);
  if (loc.country)
    params.set("country", loc.country);
  if (loc.countryCode)
    params.set("cc", loc.countryCode);
  return `/weather/${encodeURIComponent(loc.slug)}?${params.toString()}`;
}
async function handler4(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS4 });
  }
  if (request.method !== "GET") {
    return jsonResponse3({ error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit3(clientIp);
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS3),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return jsonResponse3({ error: "Rate limit exceeded" }, 429, {
      "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
      ...rateHeaders
    });
  }
  const url = new URL(request.url);
  const city = url.searchParams.get("city")?.trim() ?? "";
  const hasCoords = url.searchParams.has("lat") || url.searchParams.has("lon");
  const unitsParam = url.searchParams.get("units")?.toLowerCase() === "imperial" ? "imperial" : "metric";
  const openMeteoBase = (getEnv4("OPEN_METEO_API_URL") || getEnv4("VITE_OPEN_METEO_API_URL") || "https://api.open-meteo.com/v1").replace(/\/+$/, "");
  const geocodingBase = (getEnv4("OPEN_METEO_GEOCODING_URL") || getEnv4("VITE_OPEN_METEO_GEOCODING_URL") || "https://geocoding-api.open-meteo.com/v1").replace(/\/+$/, "");
  let location;
  if (hasCoords) {
    const lat = Number(url.searchParams.get("lat"));
    const lon = Number(url.searchParams.get("lon"));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return jsonResponse3({ error: "Invalid lat/lon coordinates" }, 400, rateHeaders);
    }
    const label = city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    location = {
      name: label,
      country: "",
      lat,
      lon,
      timezone: "auto",
      slug: city ? slugify(city) : `coord-${lat.toFixed(2)}-${lon.toFixed(2)}`
    };
  } else if (city) {
    const geoParams = new URLSearchParams({
      name: city,
      count: "1",
      language: "en",
      format: "json"
    });
    try {
      const geoRaw = await fetchJson(`${geocodingBase}/search?${geoParams}`);
      const first = geoRaw.results?.[0];
      if (!first || typeof first.latitude !== "number" || typeof first.longitude !== "number") {
        return jsonResponse3({ error: `Location not found for "${city}"` }, 404, rateHeaders);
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
        elevationM: typeof first.elevation === "number" ? first.elevation : void 0,
        slug: slugify(resolvedName, first.country_code)
      };
    } catch {
      return jsonResponse3({ error: "Geocoding upstream unavailable" }, 502, rateHeaders);
    }
  } else {
    return jsonResponse3(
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
      "wind_gusts_10m"
    ].join(","),
    hourly: ["dew_point_2m", "visibility", "uv_index"].join(","),
    daily: [
      "temperature_2m_min",
      "temperature_2m_max",
      "precipitation_probability_max",
      "uv_index_max",
      "sunrise",
      "sunset"
    ].join(",")
  });
  let raw;
  try {
    raw = await fetchJson(`${openMeteoBase}/forecast?${forecastParams}`);
  } catch {
    return jsonResponse3({ error: "Weather upstream unavailable" }, 502, rateHeaders);
  }
  if (!raw?.current) {
    return jsonResponse3({ error: "Invalid weather payload from upstream" }, 502, rateHeaders);
  }
  const cur = raw.current;
  const curTime = cur.time ?? (/* @__PURE__ */ new Date()).toISOString().slice(0, 16);
  const hourPrefix = curTime.slice(0, 13);
  const hourlyTimes = raw.hourly?.time ?? [];
  const hourIdx = Math.max(
    0,
    hourlyTimes.findIndex((t) => t.startsWith(hourPrefix))
  );
  const isImperial = unitsParam === "imperial";
  const convertTemp = (c) => isImperial ? round1(c * 9 / 5 + 32) : round1(c);
  const convertWind = (kmh) => isImperial ? round1(kmh * 0.621371) : round1(kmh);
  const convertPrecip = (mm) => isImperial ? round2(mm / 25.4) : round1(mm);
  const convertPressure = (hpa) => isImperial ? round2(hpa * 0.029529983) : Math.round(hpa);
  const convertDist = (km) => isImperial ? round1(km * 0.621371) : round1(km);
  const code = num(cur.weather_code);
  const isDay = cur.is_day === 1;
  const wmo = WMO_CODES[code] ?? { label: "Variable clouds", category: "partly-cloudy" };
  const tempC = num(cur.temperature_2m);
  const feelsC = num(cur.apparent_temperature, tempC);
  const windDirDeg = num(cur.wind_direction_10m);
  const windCompass = degreesToCompass(windDirDeg);
  const visibilityKm = num(raw.hourly?.visibility?.[hourIdx], 1e4) / 1e3;
  const dewPointC = num(raw.hourly?.dew_point_2m?.[hourIdx], tempC - 4);
  const uvIndex = round1(num(raw.hourly?.uv_index?.[hourIdx], 0));
  const unitLabels = isImperial ? { system: "imperial", temperature: "\xB0F", wind: "mph", precipitation: "in", pressure: "inHg", distance: "mi" } : { system: "metric", temperature: "\xB0C", wind: "km/h", precipitation: "mm", pressure: "hPa", distance: "km" };
  const resolvedLocation = {
    ...location,
    timezone: raw.timezone || location.timezone,
    elevationM: typeof raw.elevation === "number" ? raw.elevation : location.elevationM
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
    uvIndex
  };
  const today = raw.daily?.time?.[0] ? {
    date: raw.daily.time[0],
    tempMin: convertTemp(num(raw.daily.temperature_2m_min?.[0])),
    tempMax: convertTemp(num(raw.daily.temperature_2m_max?.[0])),
    precipitationProbabilityPct: Math.round(num(raw.daily.precipitation_probability_max?.[0])),
    uvIndexMax: round1(num(raw.daily.uv_index_max?.[0])),
    sunrise: raw.daily.sunrise?.[0] ?? null,
    sunset: raw.daily.sunset?.[0] ?? null
  } : null;
  const placeLabel = [resolvedLocation.name, resolvedLocation.country].filter(Boolean).join(", ");
  const summary = `${placeLabel}: ${wmo.label}, ${currentPayload.temperature}${unitLabels.temperature} (feels like ${currentPayload.feelsLike}${unitLabels.temperature}), humidity ${currentPayload.humidityPct}%, wind ${currentPayload.windSpeed} ${unitLabels.wind} ${windCompass} (gusts ${currentPayload.windGust} ${unitLabels.wind}), pressure ${currentPayload.pressure} ${unitLabels.pressure}, precipitation ${currentPayload.precipitation} ${unitLabels.precipitation}.`;
  return jsonResponse3(
    {
      location: {
        name: resolvedLocation.name,
        region: resolvedLocation.region ?? null,
        country: resolvedLocation.country,
        countryCode: resolvedLocation.countryCode ?? null,
        lat: round2(resolvedLocation.lat),
        lon: round2(resolvedLocation.lon),
        timezone: resolvedLocation.timezone,
        elevationM: resolvedLocation.elevationM ?? null
      },
      current: currentPayload,
      today,
      units: unitLabels,
      summary,
      appUrl: buildAppUrl(resolvedLocation),
      provider: "open-meteo",
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
    },
    200,
    {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      ...rateHeaders
    }
  );
}

// api/weather.ts
var RATE_LIMIT_WINDOW_MS4 = 6e4;
var RATE_LIMIT_MAX_REQUESTS4 = 30;
var MAX_RATE_BUCKETS4 = 1e3;
var REQUEST_TIMEOUT_MS4 = 1e4;
var ipBuckets4 = /* @__PURE__ */ new Map();
var CORS_HEADERS5 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function checkRateLimit4(clientKey) {
  const now = Date.now();
  if (ipBuckets4.size > MAX_RATE_BUCKETS4) {
    for (const [key, entry2] of ipBuckets4.entries()) {
      if (now >= entry2.resetAt) {
        ipBuckets4.delete(key);
      }
    }
  }
  const entry = ipBuckets4.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS4;
    ipBuckets4.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS4 - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS4) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS4 - entry.count, resetAt: entry.resetAt };
}
function getEnv5(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
async function handler5(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS5 });
  }
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "GET, OPTIONS", ...CORS_HEADERS5 }
    });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit4(clientIp);
  const rateHeaders = {
    ...CORS_HEADERS5,
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS4),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
        ...rateHeaders
      }
    });
  }
  const url = new URL(request.url);
  const provider = url.searchParams.get("provider") ?? "weatherapi";
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return new Response(JSON.stringify({ error: "Invalid lat/lon coordinates" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders }
    });
  }
  const roundedLat = lat.toFixed(2);
  const roundedLon = lon.toFixed(2);
  let upstreamUrl;
  if (provider === "weatherapi") {
    const key = getEnv5("WEATHERAPI_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "WeatherAPI key not configured" }), {
        status: 503,
        headers: { "Content-Type": "application/json", ...rateHeaders }
      });
    }
    upstreamUrl = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(
      key
    )}&q=${roundedLat},${roundedLon}&days=3&aqi=no&alerts=no`;
  } else if (provider === "openweather") {
    const key = getEnv5("OPENWEATHER_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "OpenWeather key not configured" }), {
        status: 503,
        headers: { "Content-Type": "application/json", ...rateHeaders }
      });
    }
    upstreamUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${roundedLat}&lon=${roundedLon}&units=metric&appid=${encodeURIComponent(
      key
    )}`;
  } else {
    return new Response(JSON.stringify({ error: "Unsupported provider" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders }
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS4);
  try {
    const upstream = await fetch(upstreamUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" }
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": upstream.ok ? "public, s-maxage=300, stale-while-revalidate=600" : "no-store",
        ...rateHeaders
      }
    });
  } catch {
    return new Response(JSON.stringify({ error: "Upstream provider unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json", ...rateHeaders }
    });
  } finally {
    clearTimeout(timer);
  }
}

// api/ai-summary.ts
var RATE_LIMIT_WINDOW_MS5 = 6e4;
var RATE_LIMIT_MAX_REQUESTS5 = 20;
var MAX_RATE_BUCKETS5 = 1e3;
var REQUEST_TIMEOUT_MS5 = 3e4;
var MAX_CONTEXT_LENGTH = 6e3;
var ipBuckets5 = /* @__PURE__ */ new Map();
var CORS_HEADERS6 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
function checkRateLimit5(clientKey) {
  const now = Date.now();
  if (ipBuckets5.size > MAX_RATE_BUCKETS5) {
    for (const [key, entry2] of ipBuckets5.entries()) {
      if (now >= entry2.resetAt) {
        ipBuckets5.delete(key);
      }
    }
  }
  const entry = ipBuckets5.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS5;
    ipBuckets5.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS5 - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS5) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS5 - entry.count, resetAt: entry.resetAt };
}
function getEnv6(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
var STYLE_INSTRUCTIONS = {
  concise: "Keep the report crisp and scannable: a punchy 1-sentence headline, 2 concise sentences in summary, and 3 short bullet highlights.",
  detailed: "Provide a thorough meteorological briefing: 3 to 4 informative sentences in summary covering atmospheric shifts, timing, and trend, plus 4 to 5 concrete bullet highlights.",
  travel: "Focus on transit, commuting, packing, and outdoor planning: emphasize visibility, wind gusts, rain windows, and day-to-day shifts across the outlook in 2 to 3 sentences and 3 to 4 highlights."
};
async function handler6(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS6 });
  }
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "POST, OPTIONS", ...CORS_HEADERS6 }
    });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit5(clientIp);
  const rateHeaders = {
    ...CORS_HEADERS6,
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS5),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
        ...rateHeaders
      }
    });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders }
    });
  }
  const weatherContext = typeof body.weatherContext === "string" ? body.weatherContext.trim() : "";
  const locationName = typeof body.locationName === "string" ? body.locationName.trim() : "";
  const styleKey = body.style === "detailed" || body.style === "travel" ? body.style : "concise";
  if (!weatherContext || !locationName) {
    return new Response(
      JSON.stringify({ error: "weatherContext and locationName are required" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...rateHeaders }
      }
    );
  }
  if (weatherContext.length > MAX_CONTEXT_LENGTH) {
    return new Response(JSON.stringify({ error: "weatherContext exceeds maximum size" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders }
    });
  }
  const baseUrl = (getEnv6("NINEROUTER_BASE_URL") || "http://localhost:20128/v1").replace(
    /\/+$/,
    ""
  );
  const apiKey = getEnv6("NINEROUTER_API_KEY")?.trim();
  const requestedModel = typeof body.model === "string" && body.model.trim() ? body.model.trim() : "";
  const envModel = getEnv6("NINEROUTER_MODEL")?.trim();
  const model = requestedModel && requestedModel !== "default" ? requestedModel : envModel || "default";
  const system = [
    "You are a precise, practical meteorologist writing a grounded weather briefing.",
    "Cite ONLY numbers, units, and times that appear in the provided forecast telemetry. Never invent readings or alerts.",
    STYLE_INSTRUCTIONS[styleKey],
    "Return ONLY valid JSON (no markdown commentary) with this exact shape:",
    '{ "headline": "...", "summary": "...", "riskLevel": "low|moderate|elevated|high", "highlights": ["..."], "recommendations": { "clothing": "...", "outdoorWindow": "...", "travel": "..." } }'
  ].join("\n");
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json"
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS5);
  try {
    const upstream = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 650,
        stream: false,
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `Generate a ${styleKey} weather summary report for ${locationName} using only the telemetry below:

${weatherContext}`
          }
        ]
      })
    });
    if (!upstream.ok) {
      const errText = await upstream.text();
      return new Response(
        JSON.stringify({
          error: errText ? errText.slice(0, 300) : `Upstream HTTP ${upstream.status}`
        }),
        {
          status: upstream.status,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            ...rateHeaders
          }
        }
      );
    }
    const payload = await upstream.json();
    return new Response(
      JSON.stringify({
        content: payload.choices?.[0]?.message?.content ?? "",
        model: payload.model || model,
        usage: payload.usage
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          ...rateHeaders
        }
      }
    );
  } catch {
    return new Response(JSON.stringify({ error: "9Router upstream unavailable" }), {
      status: 502,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...rateHeaders
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

// api/ai-models.ts
var RATE_LIMIT_WINDOW_MS6 = 6e4;
var RATE_LIMIT_MAX_REQUESTS6 = 30;
var MAX_RATE_BUCKETS6 = 1e3;
var REQUEST_TIMEOUT_MS6 = 1e4;
var CORS_HEADERS7 = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization"
};
var ipBuckets6 = /* @__PURE__ */ new Map();
function pruneRateBuckets3(now) {
  if (ipBuckets6.size <= MAX_RATE_BUCKETS6)
    return;
  for (const [key, entry] of ipBuckets6.entries()) {
    if (now >= entry.resetAt) {
      ipBuckets6.delete(key);
    }
  }
}
function checkRateLimit6(clientKey) {
  const now = Date.now();
  pruneRateBuckets3(now);
  const entry = ipBuckets6.get(clientKey);
  if (!entry || now >= entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS6;
    ipBuckets6.set(clientKey, { count: 1, resetAt });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS6 - 1, resetAt };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS6) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }
  entry.count += 1;
  return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS6 - entry.count, resetAt: entry.resetAt };
}
function getEnv7(name) {
  const g = globalThis;
  return g.process?.env?.[name];
}
async function handler7(request) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS7 });
  }
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "GET, OPTIONS",
        ...CORS_HEADERS7
      }
    });
  }
  const clientIp = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("cf-connecting-ip") ?? "anonymous";
  const rate = checkRateLimit6(clientIp);
  const rateHeaders = {
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS6),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1e3))
  };
  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1e3))),
        ...CORS_HEADERS7,
        ...rateHeaders
      }
    });
  }
  const baseUrl = (getEnv7("NINEROUTER_BASE_URL") || "http://localhost:20128/v1").replace(
    /\/+$/,
    ""
  );
  const apiKey = getEnv7("NINEROUTER_API_KEY")?.trim();
  const headers = {
    Accept: "application/json"
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS6);
  try {
    const upstream = await fetch(`${baseUrl}/models`, {
      method: "GET",
      headers,
      signal: controller.signal
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...CORS_HEADERS7,
        ...rateHeaders
      }
    });
  } catch {
    return new Response(JSON.stringify({ error: "9Router upstream unavailable" }), {
      status: 502,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...CORS_HEADERS7,
        ...rateHeaders
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

// server/apiRouter.ts
var API_ROUTES = {
  "/api/health": handler,
  "/api/forecast": handler2,
  "/api/geocode": handler3,
  "/api/current-weather": handler4,
  "/api/weather": handler5,
  "/api/ai-summary": handler6,
  "/api/ai-models": handler7
};
var MAX_BODY_BYTES = 1048576;
function normalizePathname(rawPathname) {
  if (rawPathname.length > 1 && rawPathname.endsWith("/")) {
    return rawPathname.replace(/\/+$/, "");
  }
  return rawPathname;
}
async function handleApiRequest(request) {
  const url = new URL(request.url);
  const pathname = normalizePathname(url.pathname);
  if (pathname !== "/api" && !pathname.startsWith("/api/")) {
    return null;
  }
  const handler8 = API_ROUTES[pathname];
  if (!handler8) {
    return new Response(JSON.stringify({ error: "API endpoint not found" }), {
      status: 404,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });
  }
  try {
    return await handler8(request);
  } catch {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store"
      }
    });
  }
}
var PayloadTooLargeError = class extends Error {
  constructor() {
    super("Request body exceeds maximum allowed size");
    this.name = "PayloadTooLargeError";
  }
};
async function readNodeRequestBody(req) {
  const chunks = [];
  let totalBytes = 0;
  return new Promise((resolve, reject) => {
    let settled = false;
    const onData = (chunk) => {
      if (settled)
        return;
      const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        req.removeListener("data", onData);
        req.removeListener("end", onEnd);
        req.removeListener("error", onError);
        req.resume();
        reject(new PayloadTooLargeError());
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => {
      if (settled)
        return;
      settled = true;
      resolve(Buffer.concat(chunks));
    };
    const onError = (err) => {
      if (settled)
        return;
      settled = true;
      reject(err);
    };
    req.on("data", onData);
    req.on("end", onEnd);
    req.on("error", onError);
  });
}
async function dispatchNodeApiRequest(req, res) {
  const rawUrl = req.url ?? "/";
  const queryIdx = rawUrl.indexOf("?");
  const rawPath = queryIdx >= 0 ? rawUrl.slice(0, queryIdx) : rawUrl;
  const pathname = normalizePathname(rawPath);
  if (pathname !== "/api" && !pathname.startsWith("/api/")) {
    return false;
  }
  const host = req.headers.host ?? "localhost:3000";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(key, value);
    } else if (Array.isArray(value)) {
      headers.set(key, value.join(", "));
    }
  }
  if (!headers.has("x-forwarded-for") && req.socket?.remoteAddress) {
    headers.set("x-forwarded-for", req.socket.remoteAddress);
  }
  const method = (req.method ?? "GET").toUpperCase();
  let body;
  if (method !== "GET" && method !== "HEAD") {
    try {
      const buf = await readNodeRequestBody(req);
      if (buf.length > 0) {
        body = new Uint8Array(buf);
      }
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        res.statusCode = 413;
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        res.end(JSON.stringify({ error: err.message }));
        return true;
      }
      res.statusCode = 400;
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      res.end(JSON.stringify({ error: "Failed to read request body" }));
      return true;
    }
  }
  const webRequest = new Request(`http://${host}${rawUrl}`, {
    method,
    headers,
    body
  });
  const webResponse = await handleApiRequest(webRequest);
  if (!webResponse) {
    return false;
  }
  res.statusCode = webResponse.status;
  webResponse.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });
  if (method === "HEAD") {
    res.end();
    return true;
  }
  const responseBuffer = Buffer.from(await webResponse.arrayBuffer());
  res.end(responseBuffer);
  return true;
}

// server/index.ts
var gzipAsync = promisify(gzip);
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var HOST = process.env.HOST || "0.0.0.0";
var PORT = Number(process.env.PORT || "3000");
var STATIC_DIR = path.resolve(process.env.STATIC_DIR || path.join(__dirname, "../dist"));
var INDEX_HTML_PATH = path.join(STATIC_DIR, "index.html");
var GZIP_MIN_BYTES = 1024;
var SHUTDOWN_TIMEOUT_MS = 1e4;
var MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".map": "application/json; charset=utf-8"
};
var COMPRESSIBLE_TYPES = [
  "text/",
  "application/json",
  "application/javascript",
  "application/xml",
  "image/svg+xml"
];
function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
}
function isCompressible(contentType) {
  return COMPRESSIBLE_TYPES.some((prefix) => contentType.startsWith(prefix));
}
function getCacheControl(relPath) {
  const normalized = relPath.replace(/\\/g, "/");
  if (normalized === "index.html" || normalized.endsWith(".html")) {
    return "no-cache";
  }
  if (normalized.startsWith("assets/")) {
    return "public, max-age=31536000, immutable";
  }
  return "public, max-age=86400";
}
function acceptsGzip(req) {
  const header = req.headers["accept-encoding"];
  if (!header)
    return false;
  const value = Array.isArray(header) ? header.join(",") : header;
  return /\bgzip\b/i.test(value);
}
async function sendFile(req, res, filePath, relPath) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
  const cacheControl = getCacheControl(relPath);
  const data = await readFile(filePath);
  res.statusCode = 200;
  res.setHeader("Content-Type", contentType);
  res.setHeader("Cache-Control", cacheControl);
  const shouldGzip = data.length > GZIP_MIN_BYTES && isCompressible(contentType) && acceptsGzip(req);
  if (shouldGzip) {
    const compressed = await gzipAsync(data);
    res.setHeader("Content-Encoding", "gzip");
    res.setHeader("Vary", "Accept-Encoding");
    res.setHeader("Content-Length", String(compressed.length));
    res.end(req.method === "HEAD" ? void 0 : compressed);
    return;
  }
  res.setHeader("Content-Length", String(data.length));
  res.end(req.method === "HEAD" ? void 0 : data);
}
async function tryStatFile(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile();
  } catch {
    return false;
  }
}
async function serveStatic(req, res, rawPath) {
  const method = (req.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    res.statusCode = 405;
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Allow", "GET, HEAD");
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Malformed URI" }));
    return;
  }
  if (decodedPath.includes("\0")) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Invalid path" }));
    return;
  }
  const trimmed = decodedPath.replace(/^\/+/, "");
  const resolved = path.resolve(STATIC_DIR, trimmed || "index.html");
  if (resolved !== STATIC_DIR && !resolved.startsWith(STATIC_DIR + path.sep)) {
    res.statusCode = 403;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Forbidden" }));
    return;
  }
  if (await tryStatFile(resolved)) {
    const relPath = path.relative(STATIC_DIR, resolved);
    await sendFile(req, res, resolved, relPath);
    return;
  }
  if (decodedPath.startsWith("/assets/")) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Not found");
    return;
  }
  if (await tryStatFile(INDEX_HTML_PATH)) {
    await sendFile(req, res, INDEX_HTML_PATH, "index.html");
    return;
  }
  res.statusCode = 404;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ error: "Frontend build not found" }));
}
var server = http.createServer((req, res) => {
  applySecurityHeaders(res);
  const rawUrl = req.url ?? "/";
  const queryIdx = rawUrl.indexOf("?");
  const rawPath = queryIdx >= 0 ? rawUrl.slice(0, queryIdx) : rawUrl;
  dispatchNodeApiRequest(req, res).then(async (handled) => {
    if (handled)
      return;
    await serveStatic(req, res, rawPath);
  }).catch((err) => {
    console.error("[cirrus-server] Request error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ error: "Internal server error" }));
    } else {
      res.end();
    }
  });
});
server.listen(PORT, HOST, () => {
  const weatherApiEnabled = Boolean(process.env.WEATHERAPI_KEY?.trim());
  const openWeatherEnabled = Boolean(process.env.OPENWEATHER_API_KEY?.trim());
  const nineRouterConfigured = Boolean(process.env.NINEROUTER_BASE_URL?.trim());
  console.log(
    `[cirrus-server] Listening on http://${HOST}:${PORT} (static: ${STATIC_DIR}) providers={openMeteo:true, weatherApi:${weatherApiEnabled}, openWeather:${openWeatherEnabled}, nineRouter:${nineRouterConfigured}}`
  );
});
var shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown)
    return;
  shuttingDown = true;
  console.log(`[cirrus-server] Received ${signal}, shutting down gracefully...`);
  const forceTimer = setTimeout(() => {
    console.error("[cirrus-server] Forced exit after timeout");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceTimer.unref();
  server.close((err) => {
    clearTimeout(forceTimer);
    if (err) {
      console.error("[cirrus-server] Error closing server:", err);
      process.exit(1);
    }
    process.exit(0);
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
//# sourceMappingURL=index.mjs.map
