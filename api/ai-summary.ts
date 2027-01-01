/**
 * Lightweight edge/serverless proxy for 9Router AI weather summary generation.
 * Keeps NINEROUTER_API_KEY and upstream gateway URL server-side in production.
 *
 * Compatible with Vercel Edge Functions, Cloudflare Workers (with minor adapter),
 * or any Web Standard Fetch API runtime.
 *
 * Environment variables (server-side only):
 *   NINEROUTER_BASE_URL - 9Router OpenAI-compatible base URL (default: http://localhost:20128/v1)
 *   NINEROUTER_API_KEY  - Optional 9Router API key
 *   NINEROUTER_MODEL    - Default model alias/combo (default: default)
 */

export const config = {
  runtime: "edge",
};

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_BUCKETS = 1_000;
const REQUEST_TIMEOUT_MS = 30_000;
const MAX_CONTEXT_LENGTH = 6_000;
const ipBuckets = new Map<string, { count: number; resetAt: number }>();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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

const STYLE_INSTRUCTIONS: Record<string, string> = {
  concise:
    "Keep the report crisp and scannable: a punchy 1-sentence headline, 2 concise sentences in summary, and 3 short bullet highlights.",
  detailed:
    "Provide a thorough meteorological briefing: 3 to 4 informative sentences in summary covering atmospheric shifts, timing, and trend, plus 4 to 5 concrete bullet highlights.",
  travel:
    "Focus on transit, commuting, packing, and outdoor planning: emphasize visibility, wind gusts, rain windows, and day-to-day shifts across the outlook in 2 to 3 sentences and 3 to 4 highlights.",
};

interface SummaryRequestBody {
  weatherContext?: unknown;
  locationName?: unknown;
  style?: unknown;
  model?: unknown;
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json", Allow: "POST, OPTIONS", ...CORS_HEADERS },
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

  let body: SummaryRequestBody;
  try {
    body = (await request.json()) as SummaryRequestBody;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders },
    });
  }

  const weatherContext =
    typeof body.weatherContext === "string" ? body.weatherContext.trim() : "";
  const locationName =
    typeof body.locationName === "string" ? body.locationName.trim() : "";
  const styleKey =
    body.style === "detailed" || body.style === "travel" ? body.style : "concise";

  if (!weatherContext || !locationName) {
    return new Response(
      JSON.stringify({ error: "weatherContext and locationName are required" }),
      {
        status: 400,
        headers: { "Content-Type": "application/json", ...rateHeaders },
      }
    );
  }

  if (weatherContext.length > MAX_CONTEXT_LENGTH) {
    return new Response(JSON.stringify({ error: "weatherContext exceeds maximum size" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...rateHeaders },
    });
  }

  const baseUrl = (getEnv("NINEROUTER_BASE_URL") || "http://localhost:20128/v1").replace(
    /\/+$/,
    ""
  );
  const apiKey = getEnv("NINEROUTER_API_KEY")?.trim();
  const requestedModel =
    typeof body.model === "string" && body.model.trim() ? body.model.trim() : "";
  const envModel = getEnv("NINEROUTER_MODEL")?.trim();
  const model =
    requestedModel && requestedModel !== "default"
      ? requestedModel
      : envModel || "default";

  const system = [
    "You are a precise, practical meteorologist writing a grounded weather briefing.",
    "Cite ONLY numbers, units, and times that appear in the provided forecast telemetry. Never invent readings or alerts.",
    STYLE_INSTRUCTIONS[styleKey],
    "Return ONLY valid JSON (no markdown commentary) with this exact shape:",
    '{ "headline": "...", "summary": "...", "riskLevel": "low|moderate|elevated|high", "highlights": ["..."], "recommendations": { "clothing": "...", "outdoorWindow": "...", "travel": "..." } }',
  ].join("\n");

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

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
            content: `Generate a ${styleKey} weather summary report for ${locationName} using only the telemetry below:\n\n${weatherContext}`,
          },
        ],
      }),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      return new Response(
        JSON.stringify({
          error: errText ? errText.slice(0, 300) : `Upstream HTTP ${upstream.status}`,
        }),
        {
          status: upstream.status,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
            ...rateHeaders,
          },
        }
      );
    }

    const payload = (await upstream.json()) as {
      model?: string;
      choices?: Array<{ message?: { content?: string } }>;
      usage?: unknown;
    };

    return new Response(
      JSON.stringify({
        content: payload.choices?.[0]?.message?.content ?? "",
        model: payload.model || model,
        usage: payload.usage,
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
          ...rateHeaders,
        },
      }
    );
  } catch {
    return new Response(JSON.stringify({ error: "9Router upstream unavailable" }), {
      status: 502,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...rateHeaders,
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
