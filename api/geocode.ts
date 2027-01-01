/**
 * Server-side geocoding endpoint backed by Open-Meteo Geocoding API.
 * Includes in-memory 1-hour TTL cache, rate limiting, and request timeout.
 *
 * Query parameters:
 *   q (or name)  - City/place query string (length 2..100)
 *   count        - Max results (1..20, default 8)
 *   language     - Language code (default "en")
 *
 * Optional server-side environment variables:
 *   OPEN_METEO_GEOCODING_URL (falls back to VITE_OPEN_METEO_GEOCODING_URL, then https://geocoding-api.open-meteo.com/v1)
 */

export const config = {
  runtime: "edge",
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const MAX_RATE_BUCKETS = 1_000;
const REQUEST_TIMEOUT_MS = 10_000;
const CACHE_TTL_MS = 60 * 60_000;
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

interface GeocodeCacheEntry {
  results: unknown[];
  expiresAt: number;
}

const ipBuckets = new Map<string, RateBucket>();
const geocodeCache = new Map<string, GeocodeCacheEntry>();

function pruneRateBuckets(now: number): void {
  if (ipBuckets.size <= MAX_RATE_BUCKETS) return;
  for (const [key, entry] of ipBuckets.entries()) {
    if (now >= entry.resetAt) {
      ipBuckets.delete(key);
    }
  }
}

function pruneCache(now: number): void {
  if (geocodeCache.size < MAX_CACHE_ENTRIES) return;
  for (const [key, entry] of geocodeCache.entries()) {
    if (now >= entry.expiresAt) {
      geocodeCache.delete(key);
    }
  }
  while (geocodeCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = geocodeCache.keys().next().value;
    if (oldestKey === undefined) break;
    geocodeCache.delete(oldestKey);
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
  const query = (url.searchParams.get("q") ?? url.searchParams.get("name") ?? "").trim();
  if (query.length < 2 || query.length > 100) {
    return jsonResponse(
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
    return jsonResponse(
      { results: cached.results },
      200,
      {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Cache": "HIT",
        ...rateHeaders,
      }
    );
  }

  const geocodingBase = (
    getEnv("OPEN_METEO_GEOCODING_URL") ||
    getEnv("VITE_OPEN_METEO_GEOCODING_URL") ||
    "https://geocoding-api.open-meteo.com/v1"
  ).replace(/\/+$/, "");

  const params = new URLSearchParams({
    name: query,
    count: String(count),
    language,
    format: "json",
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstream = await fetch(`${geocodingBase}/search?${params}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!upstream.ok) {
      throw new Error(`Upstream HTTP ${upstream.status}`);
    }
    const payload = (await upstream.json()) as { results?: unknown };
    const results = Array.isArray(payload?.results) ? payload.results : [];

    pruneCache(Date.now());
    geocodeCache.set(cacheKey, {
      results,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return jsonResponse(
      { results },
      200,
      {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        "X-Cache": "MISS",
        ...rateHeaders,
      }
    );
  } catch {
    return jsonResponse(
      { error: "Geocoding upstream unavailable" },
      502,
      {
        "Cache-Control": "no-store",
        ...rateHeaders,
      }
    );
  } finally {
    clearTimeout(timer);
  }
}
