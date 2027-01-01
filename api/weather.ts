/**
 * Lightweight edge/serverless proxy for API-key-protected weather providers
 * (WeatherAPI / OpenWeatherMap fallback).
 *
 * Compatible with Vercel Edge Functions, Cloudflare Workers (with minor adapter),
 * or any Web Standard Fetch API runtime.
 *
 * Environment variables (server-side only):
 *   WEATHERAPI_KEY       - WeatherAPI.com API key
 *   OPENWEATHER_API_KEY  - OpenWeatherMap API key
 *
 * Query parameters:
 *   provider=weatherapi|openweather
 *   lat=<number>
 *   lon=<number>
 */

export const config = {
  runtime: "edge",
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MAX_RATE_BUCKETS = 1_000;
const REQUEST_TIMEOUT_MS = 10_000;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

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

function getEnv(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name];
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "GET, OPTIONS", ...CORS_HEADERS },
    });
  }

  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("cf-connecting-ip") ??
    "anonymous";
  const rate = checkRateLimit(clientIp);
  const rateHeaders = {
    ...CORS_HEADERS,
    "X-RateLimit-Limit": String(RATE_LIMIT_MAX_REQUESTS),
    "X-RateLimit-Remaining": String(rate.remaining),
    "X-RateLimit-Reset": String(Math.ceil(rate.resetAt / 1000)),
  };

  if (!rate.allowed) {
    return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(Math.max(1, Math.ceil((rate.resetAt - Date.now()) / 1000))),
        ...rateHeaders,
      },
    });
  }

  const url = new URL(request.url);
  const provider = url.searchParams.get("provider") ?? "weatherapi";
  const lat = Number(url.searchParams.get("lat"));
  const lon = Number(url.searchParams.get("lon"));

  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return new Response(JSON.stringify({ error: "Invalid lat/lon coordinates" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders },
    });
  }

  const roundedLat = lat.toFixed(2);
  const roundedLon = lon.toFixed(2);

  let upstreamUrl: string;
  if (provider === "weatherapi") {
    const key = getEnv("WEATHERAPI_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "WeatherAPI key not configured" }), {
        status: 503,
        headers: { "Content-Type": "application/json", ...rateHeaders },
      });
    }
    upstreamUrl = `https://api.weatherapi.com/v1/forecast.json?key=${encodeURIComponent(
      key
    )}&q=${roundedLat},${roundedLon}&days=3&aqi=no&alerts=no`;
  } else if (provider === "openweather") {
    const key = getEnv("OPENWEATHER_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "OpenWeather key not configured" }), {
        status: 503,
        headers: { "Content-Type": "application/json", ...rateHeaders },
      });
    }
    upstreamUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${roundedLat}&lon=${roundedLon}&units=metric&appid=${encodeURIComponent(
      key
    )}`;
  } else {
    return new Response(JSON.stringify({ error: "Unsupported provider" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders },
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstream = await fetch(upstreamUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": upstream.ok
          ? "public, s-maxage=300, stale-while-revalidate=600"
          : "no-store",
        ...rateHeaders,
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Upstream provider unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json", ...rateHeaders },
    });
  } finally {
    clearTimeout(timer);
  }
}
