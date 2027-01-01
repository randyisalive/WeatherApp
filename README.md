# Cirrus Weather

Real-time hyper-local weather dashboard built with React, Vite, TypeScript, TanStack Query, and Material UI (`@mui/material` v9). All external weather, geocoding, and 9Router AI requests are routed through the built-in server-side API by default.

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and set any optional provider keys (`WEATHERAPI_KEY`, `OPENWEATHER_API_KEY`, `NINEROUTER_API_KEY`, `NINEROUTER_MODEL`).
2. Build and start the container:

```bash
docker compose up -d --build
```

The app and server-side API are served at `http://localhost:3000` (configurable via `APP_PORT`). Healthcheck: `http://localhost:3000/api/health`.

> **Note:** Inside Docker Compose, `NINEROUTER_BASE_URL` defaults to `http://host.docker.internal:20128/v1` so the container can reach a 9Router instance running on your host machine.

## Architecture

- **Frontend SPA (`src/`)** — React + MUI dashboard that calls same-origin `/api/*` endpoints (`/api/forecast`, `/api/geocode`, `/api/ai-summary`, `/api/ai-models`). Set `VITE_DIRECT_FETCH=true` only for static-only hosting (e.g., GitHub Pages).
- **Unified Server (`server/` + `api/`)** — Zero-dependency Node.js production server (`dist-server/index.mjs`) with gzip compression, security headers, SPA fallback, caching, rate limiting, and graceful shutdown. The same `/api/*` router is mounted automatically in `npm run dev` and `npm run preview`.

## Documentation

- [API & 9Router AI Agent Documentation](./docs/API.md) — `/api/health`, `/api/forecast`, `/api/geocode`, `/api/current-weather`, `/api/weather`, `/api/ai-summary`, `/api/ai-models`, schemas, rate limits, deep links, and OpenAI-compatible tool definitions.

## Scripts

- `npm run dev` — start local Vite dev server with all `/api/*` routes mounted
- `npm run typecheck` — run TypeScript type checking
- `npm run lint` — run ESLint
- `npm test` — run Vitest unit and component tests
- `npm run build` — build production SPA (`dist/`) and Node server (`dist-server/index.mjs`)
- `npm run build:client` — build frontend SPA only
- `npm run build:server` — bundle Node.js server only
- `npm start` — run the built production server (`node dist-server/index.mjs`)
