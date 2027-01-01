/**
 * Healthcheck & provider readiness endpoint.
 * Returns boolean configuration flags only — never exposes secret values.
 */

export const config = {
  runtime: "edge",
};

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function getEnv(name: string): string | undefined {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> } };
  return g.process?.env?.[name];
}

function getUptimeSec(): number {
  const g = globalThis as { process?: { uptime?: () => number } };
  return typeof g.process?.uptime === "function" ? Math.round(g.process.uptime()) : 0;
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: {
        "Content-Type": "application/json",
        Allow: "GET, OPTIONS",
        ...CORS_HEADERS,
      },
    });
  }

  const weatherApiKey = getEnv("WEATHERAPI_KEY")?.trim();
  const openWeatherKey = getEnv("OPENWEATHER_API_KEY")?.trim();
  const nineRouterBase = getEnv("NINEROUTER_BASE_URL")?.trim();

  return new Response(
    JSON.stringify({
      status: "ok",
      uptimeSec: getUptimeSec(),
      timestamp: new Date().toISOString(),
      providers: {
        openMeteo: true,
        weatherApi: Boolean(weatherApiKey),
        openWeather: Boolean(openWeatherKey),
        nineRouter: Boolean(nineRouterBase || true),
      },
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...CORS_HEADERS,
      },
    }
  );
}
