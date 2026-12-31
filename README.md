# Cirrus Weather

Real-time hyper-local weather dashboard built with React, Vite, TypeScript, TanStack Query, and Material UI (`@mui/material` v9).

## Documentation

- [API & 9Router AI Agent Documentation](./docs/API.md) — `GET /api/current-weather?city=...`, proxy endpoints, schemas, rate limits, deep links, and OpenAI-compatible tool definitions for connecting a 9Router AI agent.

## Scripts

- `npm run dev` — start local Vite dev server (proxies `/9router` to `NINEROUTER_BASE_URL`)
- `npm run typecheck` — run TypeScript type checking
- `npm run lint` — run ESLint
- `npm test` — run Vitest unit and component tests
- `npm run build` — build production bundle
