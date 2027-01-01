# Cirrus Weather API Documentation (for 9Router AI Agents)

This document describes the weather, geocoding, and AI summary endpoints used by **Cirrus Weather**, plus ready-to-use tool schemas and examples so a **9Router** AI agent can read current weather using this app.

## Architecture Overview

Cirrus Weather consists of:

1. **Frontend SPA (Vite + React + Material UI)** — Fetches forecasts, geocoding, and 9Router AI briefings through same-origin server-side `/api/*` endpoints by default, and renders shareable location routes (`/weather/:slug`). Set `VITE_DIRECT_FETCH=true` only for static-only hosting (e.g., GitHub Pages).
2. **Production Node.js Server (`server/index.ts` + `server/apiRouter.ts`)** — Zero-dependency HTTP server bundled to `dist-server/index.mjs` (used in Docker Compose via `npm start`) that serves both the built SPA (`dist/`) and all `/api/*` handlers with gzip compression, security headers, SPA history fallback, and graceful shutdown. The exact same router is mounted in `npm run dev` and `npm run preview` via [vite.config.ts](../vite.config.ts).
3. **Server-Side API Handlers (`api/`)** — Web Standard Fetch API handlers:
   - `GET /api/health` ([api/health.ts](../api/health.ts)) — Healthcheck & boolean provider readiness flags (used by Docker Compose).
   - `GET /api/forecast` ([api/forecast.ts](../api/forecast.ts)) — Server-side Open-Meteo full forecast fetch (14-day + 48h hourly + 4h past) with 5-minute TTL cache and automatic failover to WeatherAPI when `WEATHERAPI_KEY` is set.
   - `GET /api/geocode` ([api/geocode.ts](../api/geocode.ts)) — Server-side Open-Meteo geocoding proxy with 1-hour TTL cache.
   - **`GET /api/current-weather`** ([api/current-weather.ts](../api/current-weather.ts)) — **Recommended for 9Router AI agents.** Resolves `?city=...` or `?lat=...&lon=...` and returns normalized JSON with a ready-to-read `summary` string and `appUrl` deep link.
   - `GET /api/weather` ([api/weather.ts](../api/weather.ts)) — Server-side proxy for API-key-protected fallback providers (`weatherapi` and `openweather`).
   - `GET /api/ai-models` ([api/ai-models.ts](../api/ai-models.ts)) — Server-side proxy to list available 9Router models (`${NINEROUTER_BASE_URL}/models`).
   - `POST /api/ai-summary` ([api/ai-summary.ts](../api/ai-summary.ts)) — Server-side proxy to your 9Router OpenAI-compatible gateway (`${NINEROUTER_BASE_URL}/chat/completions`).
4. **Upstream APIs** (called server-side):
   - Open-Meteo Forecast API (`https://api.open-meteo.com/v1/forecast`)
   - Open-Meteo Geocoding API (`https://geocoding-api.open-meteo.com/v1/search`)
   - Optional WeatherAPI.com / OpenWeatherMap fallbacks
   - 9Router OpenAI-compatible gateway

---

## 0a. Server-Side App & Health Endpoints

### `GET /api/health`

Source: [api/health.ts](../api/health.ts)

Returns container/server health and boolean configuration flags (never exposes secret values):

```json
{
  "status": "ok",
  "uptimeSec": 42,
  "timestamp": "2027-01-01T00:00:00.000Z",
  "providers": {
    "openMeteo": true,
    "weatherApi": false,
    "openWeather": false,
    "nineRouter": true
  }
}
```

### `GET /api/forecast`

Source: [api/forecast.ts](../api/forecast.ts)

Used by the frontend SPA for full forecast data (14-day daily + 48h hourly + 4h past).

- **Query params:** `lat` (or `latitude`), `lon` (or `longitude`) — required finite coordinates.
- **Caching:** 5-minute in-memory TTL cache (`X-Cache: HIT|MISS`, `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`).
- **Failover:** Automatically falls back server-side to WeatherAPI when `WEATHERAPI_KEY` is configured and Open-Meteo fails.
- **Response:** `{ "provider": "open-meteo" | "weatherapi", "data": { ... } }` with `X-Weather-Provider` header.
- **Rate limit:** `60` requests per `60s` per client IP.

### `GET /api/geocode`

Source: [api/geocode.ts](../api/geocode.ts)

Used by the frontend location search bar.

- **Query params:** `q` (or `name`, length `2..100`, required), `count` (`1..20`, default `8`), `language` (default `"en"`).
- **Caching:** 1-hour in-memory TTL cache (`X-Cache: HIT|MISS`, `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`).
- **Response:** `{ "results": [ ... ] }`.
- **Rate limit:** `60` requests per `60s` per client IP.

### `GET /api/ai-models`

Source: [api/ai-models.ts](../api/ai-models.ts)

Proxies `GET ${NINEROUTER_BASE_URL}/models` using server-side `NINEROUTER_API_KEY` so credentials never reach the browser.

- **Caching:** `Cache-Control: no-store`.
- **Rate limit:** `30` requests per `60s` per client IP.

---

## 0. Normalized Current Weather Endpoint — `GET /api/current-weather`

Source: [api/current-weather.ts](../api/current-weather.ts) • Dev/Preview middleware: [vite.config.ts](../vite.config.ts)

Single keyless endpoint built for **9Router AI agents**. Works out of the box locally when running `npm run dev` (`http://localhost:5173/api/current-weather`) or `npm run preview`, and deploys directly as an Edge Function.

### Query Parameters

| Parameter | Required | Default  | Description |
| --------- | -------- | -------- | ----------- |
| `city`    | Conditional | —     | City or place query (geocoded via Open-Meteo). Required unless `lat` & `lon` are given. |
| `lat`     | Conditional | —     | Latitude (`-90` to `90`). If provided, `lon` is also required and skips geocoding. |
| `lon`     | Conditional | —     | Longitude (`-180` to `180`). |
| `units`   | No       | `metric` | `metric` (`°C`, `km/h`, `mm`, `hPa`, `km`) or `imperial` (`°F`, `mph`, `in`, `inHg`, `mi`). |

### Example Requests

```bash
# By city name (local Vite dev server)
curl "http://localhost:5173/api/current-weather?city=Jakarta"

# By coordinates in imperial units
curl "http://localhost:5173/api/current-weather?lat=35.68&lon=139.65&units=imperial"
```

### Example Response (`200 OK`)

```json
{
  "location": {
    "name": "Jakarta",
    "region": "Jakarta",
    "country": "Indonesia",
    "countryCode": "ID",
    "lat": -6.21,
    "lon": 106.85,
    "timezone": "Asia/Jakarta",
    "elevationM": 12
  },
  "current": {
    "time": "2026-12-31T19:15",
    "condition": { "code": 2, "label": "Partly cloudy", "category": "partly-cloudy", "isDay": false },
    "temperature": 28.4,
    "feelsLike": 33.1,
    "humidityPct": 78,
    "dewPoint": 24.2,
    "precipitation": 0,
    "rain": 0,
    "cloudCoverPct": 48,
    "pressure": 1010,
    "windSpeed": 11.5,
    "windGust": 22,
    "windDirectionDeg": 280,
    "windDirectionCompass": "W",
    "visibility": 10,
    "uvIndex": 0
  },
  "today": {
    "date": "2026-12-31",
    "tempMin": 25.1,
    "tempMax": 31.8,
    "precipitationProbabilityPct": 45,
    "uvIndexMax": 9.2,
    "sunrise": "2026-12-31T05:39",
    "sunset": "2026-12-31T18:09"
  },
  "units": {
    "system": "metric",
    "temperature": "°C",
    "wind": "km/h",
    "precipitation": "mm",
    "pressure": "hPa",
    "distance": "km"
  },
  "summary": "Jakarta, Indonesia: Partly cloudy, 28.4°C (feels like 33.1°C), humidity 78%, wind 11.5 km/h W (gusts 22 km/h), pressure 1010 hPa, precipitation 0 mm.",
  "appUrl": "/weather/jakarta-id?lat=-6.215&lon=106.845&name=Jakarta&region=Jakarta&country=Indonesia&cc=ID",
  "provider": "open-meteo",
  "fetchedAt": "2026-12-31T12:24:00.000Z"
}
```

### Headers, Rate Limit & Errors

- **CORS:** `Access-Control-Allow-Origin: *` (`GET`, `OPTIONS` supported).
- **Caching:** `Cache-Control: public, s-maxage=300, stale-while-revalidate=600` on `200`.
- **Rate limit:** `60` requests per `60s` window per client IP (`X-RateLimit-*` + `Retry-After` on `429`).
- **Errors:** `400` (missing `city` and `lat`/`lon`, or invalid coordinates), `404` (city not found), `405` (method not `GET`/`OPTIONS`), `429` (rate limit), `502` (upstream geocoding/weather failure).

---

## 1. App Weather Proxy — `GET /api/weather`

Source: [api/weather.ts](../api/weather.ts)

Proxies current weather and short-range forecasts from WeatherAPI.com or OpenWeatherMap while keeping API keys server-side.

### Query Parameters

| Parameter  | Required | Default      | Description                                              |
| ---------- | -------- | ------------ | -------------------------------------------------------- |
| `provider` | No       | `weatherapi` | `weatherapi` or `openweather`                            |
| `lat`      | **Yes**  | —            | Latitude (`-90` to `90`, finite number; rounded to 2 dp) |
| `lon`      | **Yes**  | —            | Longitude (`-180` to `180`, finite number; rounded to 2 dp) |

### Environment Variables (server-side only)

| Variable              | Used when `provider=` | Upstream endpoint |
| --------------------- | --------------------- | ----------------- |
| `WEATHERAPI_KEY`      | `weatherapi`          | `https://api.weatherapi.com/v1/forecast.json?q={lat},{lon}&days=3&aqi=no&alerts=no` |
| `OPENWEATHER_API_KEY` | `openweather`         | `https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&units=metric` |

> Never expose these keys with a `VITE_` prefix.

### Response & Headers

- Passes through the upstream provider's raw JSON response (`application/json`) and HTTP status code.
- **Caching:** `Cache-Control: public, s-maxage=300, stale-while-revalidate=600` on `2xx`; `no-store` otherwise.
- **Rate limit:** `30` requests per `60s` window per client IP (`x-forwarded-for` / `cf-connecting-ip`).
  - Response headers: `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
  - On limit exceeded (`429`), also includes `Retry-After` (seconds).

### Error Codes

| Status | Body                                            | Cause                                      |
| ------ | ----------------------------------------------- | ------------------------------------------ |
| `400`  | `{"error":"Invalid lat/lon coordinates"}`       | Missing, non-numeric, or out-of-range coords |
| `400`  | `{"error":"Unsupported provider"}`              | `provider` not `weatherapi` or `openweather` |
| `405`  | `{"error":"Method not allowed"}`                | HTTP method other than `GET`               |
| `429`  | `{"error":"Rate limit exceeded"}`               | Per-IP rate limit exceeded                 |
| `502`  | `{"error":"Upstream provider unavailable"}`     | Fetch failure talking to upstream provider |
| `503`  | `{"error":"WeatherAPI key not configured"}` / `{"error":"OpenWeather key not configured"}` | Missing server env var |

### Example Request

```bash
# WeatherAPI (default provider: current + 3-day forecast)
curl "https://<your-app-host>/api/weather?provider=weatherapi&lat=-6.21&lon=106.85"

# OpenWeatherMap (current weather in metric units)
curl "https://<your-app-host>/api/weather?provider=openweather&lat=-6.21&lon=106.85"
```

---

## 2. Keyless Forecast API (Direct — Used by This App)

Source: [src/services/weatherProviders.ts](../src/services/weatherProviders.ts)

This is the primary provider Cirrus Weather queries when `VITE_WEATHER_PROXY_URL` is unset. No API key is required.

- **Base URL:** `https://api.open-meteo.com/v1/forecast` (override via `VITE_OPEN_METEO_API_URL`)
- **Current-weather fields requested by the app:**
  `temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m`

### Minimal Current-Weather Example (Recommended for Agents)

```bash
curl "https://api.open-meteo.com/v1/forecast?latitude=-6.2088&longitude=106.8456&timezone=auto&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m"
```

### Example Response

```json
{
  "latitude": -6.25,
  "longitude": 106.875,
  "timezone": "Asia/Jakarta",
  "elevation": 12.0,
  "current_units": {
    "temperature_2m": "°C",
    "relative_humidity_2m": "%",
    "wind_speed_10m": "km/h",
    "pressure_msl": "hPa",
    "precipitation": "mm"
  },
  "current": {
    "time": "2026-12-31T19:15",
    "temperature_2m": 28.4,
    "relative_humidity_2m": 78,
    "apparent_temperature": 33.1,
    "is_day": 0,
    "precipitation": 0.0,
    "rain": 0.0,
    "weather_code": 2,
    "cloud_cover": 48,
    "pressure_msl": 1010.2,
    "wind_speed_10m": 11.5,
    "wind_direction_10m": 280,
    "wind_gusts_10m": 22.0
  }
}
```

### Full App Telemetry Query (Current + 48h Hourly + 14-Day Daily)

To fetch the full dataset Cirrus Weather normalizes into `WeatherBundle`:

```bash
curl "https://api.open-meteo.com/v1/forecast?latitude=-6.2088&longitude=106.8456&timezone=auto&forecast_days=14&past_hours=4&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant"
```

---

## 3. Location Geocoding API (City Name → Coordinates)

Source: [src/services/geocoding.ts](../src/services/geocoding.ts)

- **Base URL:** `https://geocoding-api.open-meteo.com/v1/search` (override via `VITE_OPEN_METEO_GEOCODING_URL`)

| Parameter  | Example  | Description                      |
| ---------- | -------- | -------------------------------- |
| `name`     | `Jakarta`| City, town, or location name     |
| `count`    | `8`      | Maximum number of matches        |
| `language` | `en`     | Response language                |
| `format`   | `json`   | Output format                    |

```bash
curl "https://geocoding-api.open-meteo.com/v1/search?name=Jakarta&count=5&language=en&format=json"
```

---

## 4. AI Weather Summary Proxy — `POST /api/ai-summary`

Source: [api/ai-summary.ts](../api/ai-summary.ts)

Forwards a formatted weather telemetry string to your **9Router** gateway (`${NINEROUTER_BASE_URL}/chat/completions`) and returns a structured JSON briefing string.

### Environment Variables (server-side only)

| Variable              | Default                     | Description                                |
| --------------------- | --------------------------- | ------------------------------------------ |
| `NINEROUTER_BASE_URL` | `http://localhost:20128/v1` | 9Router OpenAI-compatible API base URL     |
| `NINEROUTER_API_KEY`  | *(unset)*                   | Optional Bearer token sent to 9Router      |
| `NINEROUTER_MODEL`    | `default`                   | Overrides requested `model` when set       |

### Request Body (`application/json`)

| Field            | Type                                  | Required | Notes                                      |
| ---------------- | ------------------------------------- | -------- | ------------------------------------------ |
| `weatherContext` | `string`                              | **Yes**  | Plain-text telemetry, max `6000` chars     |
| `locationName`   | `string`                              | **Yes**  | Display name (e.g. `"Jakarta, Indonesia"`) |
| `style`          | `"concise" \| "detailed" \| "travel"` | No       | Defaults to `"concise"`                    |
| `model`          | `string`                              | No       | Used only if `NINEROUTER_MODEL` is unset   |

### Example Request

```bash
curl -X POST "https://<your-app-host>/api/ai-summary" \
  -H "Content-Type: application/json" \
  -d '{
    "locationName": "Jakarta, Indonesia",
    "style": "concise",
    "model": "default",
    "weatherContext": "Location: Jakarta, Indonesia (-6.21, 106.85, tz: Asia/Jakarta)\nCurrent: Partly cloudy, Temp 31°C, Feels like 35°C, Humidity 72%\nWind: 14 km/h WNW, Gusts 24 km/h\nAtmosphere: Pressure 1010 hPa (steady), Visibility 10 km, UV 7.4"
  }'
```

### Example Response (`200 OK`)

```json
{
  "content": "{\"headline\":\"Warm, humid afternoon\",\"summary\":\"...\",\"riskLevel\":\"moderate\",\"highlights\":[\"...\"],\"recommendations\":{\"clothing\":\"...\",\"outdoorWindow\":\"...\",\"travel\":\"...\"}}",
  "model": "gemini-2.5-flash",
  "usage": {
    "prompt_tokens": 210,
    "completion_tokens": 120,
    "total_tokens": 330
  }
}
```

### Rate Limit & Errors

- **Rate limit:** `20` requests per `60s` per client IP (`X-RateLimit-*` + `Retry-After` on `429`).
- **Caching:** `Cache-Control: no-store`.
- **Errors:** `400` (invalid JSON / missing required fields / `weatherContext` > 6,000 chars), `405` (non-`POST`), `429` (rate limit), `502` (9Router upstream unreachable), or upstream status passthrough.

---

## 5. Direct App UI Deep Links

Your 9Router agent can link users straight to a location view inside Cirrus Weather:

```text
https://<your-app-host>/weather/<slug>?lat=<lat>&lon=<lon>&name=<city>&region=<region>&country=<country>&cc=<iso2>
```

Example:

```text
https://<your-app-host>/weather/jakarta-id?lat=-6.209&lon=106.846&name=Jakarta&region=Special+Capital+Region&country=Indonesia&cc=ID
```

The route parser in [src/pages/WeatherPage.tsx](../src/pages/WeatherPage.tsx) reads `lat` and `lon` directly from query parameters (or falls back to geocoding `<slug>`).

---

## 6. Integrating with a 9Router AI Agent

### Local Dev Proxy Note

In local development, Vite proxies `/9router/*` to `NINEROUTER_BASE_URL` (default `http://localhost:20128`) in [vite.config.ts](../vite.config.ts). Your external AI agent talks directly to:

```text
http://localhost:20128/v1/chat/completions
```

### OpenAI-Compatible Tool Definitions

Register these two tools with your 9Router agent:

```json
[
  {
    "type": "function",
    "function": {
      "name": "search_location",
      "description": "Resolve a city name or place query to latitude/longitude coordinates using Cirrus Weather's geocoding source (Open-Meteo).",
      "parameters": {
        "type": "object",
        "properties": {
          "query": {
            "type": "string",
            "description": "City or place name, e.g. 'Jakarta', 'Tokyo', 'London'."
          }
        },
        "required": ["query"]
      }
    }
  },
  {
    "type": "function",
    "function": {
      "name": "get_current_weather",
      "description": "Read the current weather for a latitude/longitude using Cirrus Weather (/api/weather proxy when deployed, or Open-Meteo directly).",
      "parameters": {
        "type": "object",
        "properties": {
          "lat": { "type": "number", "description": "Latitude (-90 to 90)" },
          "lon": { "type": "number", "description": "Longitude (-180 to 180)" },
          "provider": {
            "type": "string",
            "enum": ["open-meteo", "weatherapi", "openweather"],
            "description": "Use 'open-meteo' for keyless direct access, or 'weatherapi'/'openweather' via /api/weather."
          }
        },
        "required": ["lat", "lon"]
      }
    }
  }
]
```

### Minimal Node/TypeScript Agent Tool Executor

```ts
const APP_ORIGIN = process.env.WEATHER_APP_URL ?? "http://localhost:5173"; // npm run dev or deployed URL
const NINEROUTER_BASE_URL = process.env.NINEROUTER_BASE_URL ?? "http://localhost:20128/v1";
const NINEROUTER_API_KEY = process.env.NINEROUTER_API_KEY ?? "";
const NINEROUTER_MODEL = process.env.NINEROUTER_MODEL ?? "default";

async function getCurrentWeatherByCity(
  city: string,
  units: "metric" | "imperial" = "metric"
) {
  const res = await fetch(
    `${APP_ORIGIN}/api/current-weather?city=${encodeURIComponent(city)}&units=${units}`
  );
  if (!res.ok) throw new Error(`Current weather failed: ${res.status}`);
  return res.json();
}

async function getCurrentWeatherByCoords(
  lat: number,
  lon: number,
  units: "metric" | "imperial" = "metric"
) {
  const res = await fetch(
    `${APP_ORIGIN}/api/current-weather?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}&units=${units}`
  );
  if (!res.ok) throw new Error(`Current weather failed: ${res.status}`);
  return res.json();
}

// Call 9Router with the weather telemetry returned by GET /api/current-weather
async function askWeatherAgent(userPrompt: string, telemetry: unknown) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (NINEROUTER_API_KEY) headers.Authorization = `Bearer ${NINEROUTER_API_KEY}`;

  const res = await fetch(`${NINEROUTER_BASE_URL}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: NINEROUTER_MODEL,
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content:
            "Answer using only numbers and conditions from the provided Cirrus Weather JSON telemetry.",
        },
        {
          role: "user",
          content: `${userPrompt}\n\nTelemetry:\n${JSON.stringify(telemetry)}`,
        },
      ],
    }),
  });

  if (!res.ok) throw new Error(`9Router failed: ${res.status}`);
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? "";
}
```

### WMO Weather Code Reference

When reading `current.weather_code` from Open-Meteo, Cirrus Weather maps WMO codes in [src/lib/wmo.ts](../src/lib/wmo.ts):

| Code(s) | Meaning |
| ------- | ------- |
| `0` | Clear sky |
| `1`, `2`, `3` | Mainly clear / Partly cloudy / Overcast |
| `45`, `48` | Fog / Depositing rime fog |
| `51`–`55` | Drizzle (light / moderate / dense) |
| `56`–`57`, `66`–`67` | Freezing drizzle / Freezing rain |
| `61`–`65`, `80`–`82` | Rain / Rain showers |
| `71`–`77`, `85`–`86` | Snow / Snow grains / Snow showers |
| `95`, `96`, `99` | Thunderstorm (with or without hail) |

---

## 7. Quick Environment Reference

See [.env.example](../.env.example) for the complete list of client (`VITE_*`) and server-only environment variables:

```env
# Client-side (public)
VITE_WEATHER_PROXY_URL=
VITE_OPEN_METEO_API_URL=https://api.open-meteo.com/v1
VITE_OPEN_METEO_GEOCODING_URL=https://geocoding-api.open-meteo.com/v1
VITE_9ROUTER_BASE_URL=http://localhost:20128/v1
VITE_9ROUTER_API_KEY=
VITE_9ROUTER_MODEL=default
VITE_AI_SUMMARY_AUTO=false
VITE_AI_SUMMARY_PROXY_URL=

# Server-side only (api/weather.ts, api/ai-summary.ts, vite.config.ts dev proxy)
WEATHERAPI_KEY=
OPENWEATHER_API_KEY=
NINEROUTER_BASE_URL=http://localhost:20128/v1
NINEROUTER_API_KEY=
NINEROUTER_MODEL=default
```
