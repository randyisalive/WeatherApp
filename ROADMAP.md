# Ultimate Weather Web App — Product & Engineering Roadmap

A structured, version-controlled roadmap transforming this React + Vite prototype into an industry-leading, hyper-local, real-time weather intelligence web application.

---

## Versioning System

This project strictly follows **Semantic Versioning 2.0.0 (`MAJOR.MINOR.PATCH`)** paired with pre-release channels:

```text
v<MAJOR>.<MINOR>.<PATCH>[-<PRE_RELEASE>.<BUILD>]
```

| Segment | Trigger | Examples |
| :--- | :--- | :--- |
| **`MAJOR` (`X.0.0`)** | Milestone platform capabilities, core architectural shifts, or breaking schema/storage changes. | `v1.0.0` (Core Forecast App), `v2.0.0` (WebGL Radar Engine), `v3.0.0` (Multi-Model & Climate Analytics) |
| **`MINOR` (`X.Y.0`)** | Backward-compatible user-facing features, new weather layers, new data providers, or dashboard modules. | `v1.2.0` (Air Quality & Pollen), `v2.2.0` (Hyper-Local Nowcasting) |
| **`PATCH` (`X.Y.Z`)** | Bug fixes, UI/UX polish, API fallback fixes, accessibility patches, and performance tuning. | `v1.0.1` (Timezone DST fix), `v2.0.2` (WebGL Safari memory patch) |

### Release Channels & Tags
- **`-alpha.N`** — Early feature integration; internal testing, unstable schemas.
- **`-beta.N`** — Feature-complete milestone preview; open for public testing and UX feedback.
- **`-rc.N`** — Release candidate; feature freeze, QA/accessibility audit, and performance benchmarking only.
- **Stable (`vX.Y.Z`)** — Production deployment passing all quality gates (CI tests, bundle budget, Lighthouse $\ge 95$, WCAG 2.2 AA+).

---

## Version Summary Matrix

| Version | Codename | Milestone Theme | Status |
| :--- | :--- | :--- | :--- |
| **`v0.1.0`** | *Cumulus* | Initial React + Vite Prototype | Completed |
| **`v0.2.0` – `v0.9.0`** | *Stratus* | Architecture, TypeScript, Security & Responsive Foundation | Completed |
| **`v1.0.0` – `v1.4.0`** | *Cirrus* | Core Daily Weather, AQI, Alerts & Offline PWA | In Progress (`v1.0.0` done) |
| **`v2.0.0` – `v2.3.0`** | *Nimbus* | Real-Time WebGL Radar, Atmospheric Maps & Nowcasting | Planned |
| **`v3.0.0` – `v3.3.0`** | *Mesoscale* | Ensemble Models, Historical Climate & Vertical Dashboards | Planned |
| **`v4.0.0` – `v4.3.0`** | *Jetstream* | AI Meteorologist, Personalization, PWS IoT & Widgets | Planned |
| **`v5.0.0`** | *Atmosphere* | Global Scale, WCAG AAA, i18n & Extensible Layer SDK | Planned |

---

## Baseline: Existing Prototype

### `v0.1.0` — *Cumulus* (Current State)
- [x] Vite + React 18 (SWC) + React Router v6 project scaffolding.
- [x] Single-location current weather fetch hook (`useWeatherData`) and country selector (`CountryList`).
- [x] Mobile-framed viewport (`Phone`), live clock display, and current condition card (`CardCloud`).
- [x] Static build and GitHub Pages deployment scripts (`gh-pages`).

---

## Phase 0: Foundation, Security & Architecture (`v0.2.0` – `v0.9.0`)

> **Goal:** Eliminate technical debt, secure API credentials, migrate to TypeScript, and establish a responsive multi-device layout before scaling features.

### `v0.2.0` — Security & TypeScript Migration
- [x] Remove client-exposed API keys (`src/APIKEY.js`); move credentials to `.env` backed by a lightweight serverless/edge proxy with rate limiting and response caching headers (`api/weather.ts`, `.env.example`).
- [x] Migrate codebase from `.js`/`.jsx` to strict **TypeScript** (`.ts`/`.tsx`) with normalized domain interfaces (`Location`, `CurrentWeather`, `HourlyPoint`, `DailyForecast`, `WeatherAlert`).
- [x] Configure strict ESLint and Prettier (Husky pre-commit hooks & automated auditing remain optional).

### `v0.3.0` — Resilient Data Layer & Multi-Provider Adapter
- [x] Integrate **TanStack Query** for declarative caching, stale-while-revalidate updates, background polling, and request deduplication.
- [x] Implement a unified **Weather Provider Adapter** supporting seamless failover across providers (Open-Meteo primary, edge-proxied WeatherAPI fallback).
- [x] Replace dual loading booleans (`isLoading`, `isloading_1`) with granular query states, React Error Boundaries, retry backoff, and layout-preserving skeleton screens.

### `v0.4.0` — Responsive Design System & Unit Engine
- [x] Break out of the fixed mobile `Phone` wrapper into a fluid, adaptive layout across mobile, tablet, desktop, and ultrawide viewports.
- [x] Establish a token-based design system supporting Light, Dark, and **Dynamic Sky** themes (adapting palette to local time-of-day and weather state).
- [x] Build a reactive **Unit Conversion Engine** with instant switching and granular overrides:
  - Temperature: `°C`, `°F`, `K`
  - Wind: `km/h`, `mph`, `m/s`, `knots`, Beaufort scale
  - Precipitation: `mm`, `in`
  - Pressure: `hPa` (`mb`), `inHg`, `mmHg`
  - Distance: `km`, `mi`, `nmi`

### `v0.5.0` — Global Search & Geolocation
- [x] Integrate browser Geolocation API ("Current Location") with graceful permission fallbacks.
- [x] Replace static country dropdown with debounced global geocoding autocomplete (cities, districts, postal codes, airports, and `lat,lon` coordinates).
- [x] Sync active location and unit preferences to shareable URL routes (e.g., `/weather/tokyo-jp` or `/?lat=35.68&lon=139.76`).

### `v0.9.0-rc.1` — Core Foundation Release Candidate
- [x] Add automated test suite: unit tests (Vitest) and component tests (React Testing Library). Playwright E2E can be added next.
- [x] Set up GitHub Actions CI/CD pipeline with typecheck, lint, test, and bundle-size checks.

---

## Phase 1: Complete Daily Weather Experience (`v1.0.0` – `v1.4.0`)

> **Goal:** Deliver a fast, reliable, everyday weather companion covering forecasts, environmental health, alerts, and offline PWA support.

### `v1.0.0` — *Cirrus* (Production Core Release)
- [x] **Current Conditions Hero:** Temperature, "Feels Like" (Heat Index / Wind Chill / Apparent Temp), condition summary, high/low delta, and animated vector weather icons.
- [x] **Interactive 48-Hour Hourly Forecast:** Scrubber chart and timeline cards for temperature, feels-like, precipitation probability & volume, cloud cover, and wind speed/gusts.
- [x] **14-Day Extended Forecast:** Daily temperature range bars (scaled across the 2-week min/max), precipitation totals, and day/night breakdown modal.
- [x] **Atmospheric Metrics Bento Grid:**
  - UV Index with hourly exposure curve and sun-protection window
  - Humidity & Dew Point comfort indicator
  - Wind speed, gusts, and live directional compass rose
  - Barometric pressure gauge with rising/steady/falling trend arrow
  - Visibility distance and ceiling awareness
  - Solar & Lunar tracker: Sunrise, Sunset, Golden/Blue Hour arc, daylight duration delta, and Moon phase/illumination.

### `v1.1.0` — Multi-Location Management & City Comparison
- [ ] Pin/bookmark favorite locations with local persistence (`localStorage` / IndexedDB) and drag-and-drop ordering.
- [ ] Live summary sidebar/drawer displaying local time (timezone-accurate) and current conditions across all saved cities.
- [ ] Side-by-side **Location Comparison View** comparing up to 4 cities across temperature, rainfall, and daylight.

### `v1.2.0` — Air Quality, Pollen & Health Intelligence
- [ ] Real-time & 72-hour forecasted Air Quality Index supporting both **US EPA AQI** and **European EAQI** scales.
- [ ] Granular pollutant breakdown cards: $\text{PM}_{2.5}$, $\text{PM}_{10}$, $\text{O}_3$, $\text{NO}_2$, $\text{SO}_2$, and $\text{CO}$.
- [ ] Regional pollen & allergy tracking (Tree, Grass, Weed/Ragweed) and actionable health guidance for sensitive groups.

### `v1.3.0` — Official Severe Weather Alerts
- [ ] Ingest official government meteorological advisories, watches, and warnings (NWS, MeteoAlarm, JMA, BMKG, Environment Canada).
- [ ] Priority-ranked alert banners with severity color coding (Minor, Moderate, Severe, Extreme), onset/expiry countdowns, affected polygon area, and safety instructions.

### `v1.4.0` — Progressive Web App (PWA) & Push Notifications
- [ ] Full installable PWA manifest (desktop & mobile home screen shortcuts) and Service Worker offline caching.
- [ ] Offline banner showing cached forecast timestamp ("Last updated 18m ago") when network connectivity drops.
- [ ] Opt-in Web Push Notifications for severe weather alerts, imminent rain warnings, and customizable daily morning briefings.

---

## Phase 2: Interactive Maps, Radar & Nowcasting (`v2.0.0` – `v2.3.0`)

> **Goal:** Bring broadcast-grade geospatial weather visualization and minute-by-minute precipitation tracking directly into the browser.

### `v2.0.0` — *Nimbus* (Real-Time WebGL Radar Engine)
- [ ] Embed hardware-accelerated vector map canvas (**MapLibre GL JS** / **Deck.gl**) with smooth pan/zoom and sync to selected location.
- [ ] Live composite Doppler radar tile pipeline featuring 2-hour historical playback and 2-hour radar-extrapolated futurecast.
- [ ] Interactive timeline scrubber with play/pause, playback speed control, loop toggle, and color-scale legend (rain vs. freezing rain vs. snow).

### `v2.1.0` — Multi-Layer Atmospheric Overlays
- [ ] **GPU Wind Particle System:** Real-time animated wind streamlines across surface ($10\text{ m}$) and upper-air pressure levels ($850\text{ hPa}$, $500\text{ hPa}$, $250\text{ hPa}$ jet stream).
- [ ] Switchable map layers: Temperature heatmap, Visible & Infrared Satellite clouds, Mean Sea-Level Pressure isobars, Accumulated Precipitation, Snow Depth, CAPE (storm energy), and real-time Lightning strikes.
- [ ] Point-inspect crosshair: click or hover anywhere on the globe to read exact localized layer values and launch a spot forecast.

### `v2.2.0` — Hyper-Local Nowcasting (MinuteCast)
- [ ] High-resolution 60-to-120-minute precipitation intensity bar chart ("Light rain starting in 12 min, stopping in 47 min").
- [ ] Storm cell tracking vectors indicating storm speed, direction, hail probability, and estimated time of arrival.

### `v2.3.0` — Procedural Atmospheric Canvas UI
- [ ] Lightweight GPU/Canvas ambient weather scenes (physically paced rain streaks, drifting snow, volumetric fog, distant lightning flashes, and accurate starfields/sun angles).
- [ ] Automatic FPS throttling, low-power/battery-saver detection, and strict adherence to `prefers-reduced-motion`.

---

## Phase 3: Ensemble Models, Climate & Verticals (`v3.0.0` – `v3.3.0`)

> **Goal:** Empower enthusiasts, travelers, and domain professionals with forecast uncertainty modeling, multi-decade climate context, and specialized dashboards.

### `v3.0.0` — *Mesoscale* (Multi-Model Ensemble Forecasting)
- [ ] Model selector & multi-model comparison view across global and regional NWP models (**ECMWF IFS**, **NOAA GFS**, **HRRR**, **DWD ICON**, **JMA**, **Météo-France ARPEGE**).
- [ ] **Forecast Confidence & Ensemble Plumes:** Visualize 10th–90th percentile uncertainty bands ("fan charts") for temperature, wind, and precipitation so users understand forecast certainty.
- [ ] Consensus smart-blend algorithm weighting top-performing regional models.

### `v3.1.0` — Historical Weather & Climate Explorer
- [ ] 50+ year historical reanalysis lookup (ERA5 integration) for any coordinate or city.
- [ ] **Climate Context Badges:** Automatic anomaly indicators comparing today's/this week's weather against 30-year WMO climate normals (e.g., `+4.2°C above seasonal average`).
- [ ] Interactive historical charts: monthly temperature distributions, rainfall totals, frost dates, drought indices, and CSV/JSON data export.

### `v3.2.0` — Specialized Domain Modes
Switchable workspace presets tailored to specific outdoor and professional verticals:
- [ ] **Marine & Coastal:** Harmonic tide charts (high/low tide times), primary/secondary swell height, period & direction, wind waves, and sea surface temperature.
- [ ] **Aviation & Drone:** Live nearest-airport METAR/TAF raw + decoded views, density altitude, cloud base/ceiling, flight category badges (VFR/MVFR/IFR/LIFR), wind shear, and geomagnetic Kp-index.
- [ ] **Agriculture & Gardening:** Soil moisture & soil temperature by depth, reference evapotranspiration ($\text{ET}_0$), Growing Degree Days (GDD), leaf wetness, and frost alerts.
- [ ] **Astronomy & Photography:** Multi-altitude cloud cover (low/mid/high), atmospheric seeing & transparency, Bortle light-pollution overlay, Aurora oval probability, and Golden/Blue Hour planner.

### `v3.3.0` — Route & Travel Weather Planner
- [ ] Multi-waypoint **Road Trip & Flight Corridor Weather**: enter origin, destination, and departure time to view forecasted conditions along every segment at the exact ETA.
- [ ] Best-Time-To-Visit analyzer combining historical climate normals with 14-day forecasts.

---

## Phase 4: AI Intelligence, IoT & Ecosystem (`v4.0.0` – `v4.3.0`)

> **Goal:** Deliver hyper-personalized decision support, natural-language meteorological explanations, hardware station connectivity, and ubiquitous integrations.

### `v4.0.0` — *Jetstream* (Accounts, Sync & Custom Rule Engine)
- [ ] Optional privacy-first user accounts (OAuth / Passkeys) with zero-tracking anonymous mode preserved by default.
- [ ] Cross-device synchronization of saved locations, dashboard widget layouts, preferred forecast models, and custom units.
- [ ] **Custom Weather Rule Engine:** User-defined conditional triggers (e.g., *"Alert me when wind is 12–20 kt from NW, wave height > 1.2m, and lightning = 0 within 30km"*).

### `v4.1.0` — AI Meteorologist & Activity Scoring
- [ ] Grounded, citation-backed **AI Forecast Briefings** translating synoptic patterns, fronts, and model disagreements into concise plain-language explanations without hallucinating raw numbers.
- [ ] Interactive conversational planner (*"Which window this weekend has the lowest wind and UV for a 3-hour cycling ride?"*).
- [ ] Customizable **Activity & Lifestyle Indices** (Running, Cycling, Hiking, Stargazing, Car Wash, Outdoor Dining, Migraine/Pressure Sensitivity) scored hourly `0–100`.

### `v4.2.0` — Personal Weather Station (PWS) & Hyper-Local IoT
- [ ] Direct integration with consumer and prosumer weather stations (Tempest WeatherFlow, Davis Vantage, Ecowitt, Ambient Weather, Netatmo).
- [ ] Crowdsourced PWS map layer with automated quality-control outlier filtering to expose urban heat islands and valley microclimates.

### `v4.3.0` — Widgets, Calendar Sync & Power-User UX
- [ ] Dynamic `iCal` / Webcal subscription feed projecting 14-day weather icons and summaries directly into Google, Apple, and Outlook calendars.
- [ ] Embeddable responsive `<weather-widget>` Web Component and dynamic OpenGraph image generator for rich social link previews.
- [ ] Keyboard-first **Command Palette (`Cmd/Ctrl + K`)** for instant location jumping, layer toggling, model switching, and unit conversion.

---

## Phase 5: Global Scale & Platform Maturity (`v5.0.0+`)

> **Goal:** Achieve world-class accessibility, global localization, sub-100ms edge performance, and an extensible community ecosystem.

### `v5.0.0` — *Atmosphere* (Ultimate Platform Release)
- [ ] **Global Localization (i18n/l10n):** 30+ languages, full RTL layout support, localized meteorological terminology, and regional default unit conventions.
- [ ] **WCAG 2.2 AAA Accessibility:** Full keyboard navigation across charts and maps, screen-reader tabular/sonified summaries for visual graphs, high-contrast modes, and perceptually uniform colorblind-safe radar palettes (Viridis / Cividis / Okabe-Ito).
- [ ] **Edge-First Performance Architecture:** Geo-distributed edge caching, tile prefetching, Web Workers for heavy data parsing/charting, `<100ms` global TTFB, and sustained `98+` Core Web Vitals scores.
- [ ] **Open Layer & Plugin SDK:** Documented TypeScript plugin API allowing meteorologists and developers to build and share custom map shaders, chart modules, and data connectors.

---

## Release Governance & Definition of Done

Every `MINOR` and `MAJOR` release tag must satisfy the following gates prior to promotion to `main`:

1. **Correctness & Resilience:** Graceful degradation when any single upstream weather API times out or omits fields; strict runtime schema validation.
2. **Performance Budget:** Initial JS payload `< 150 KB` gzipped (heavy WebGL map & charting modules lazy-loaded via route/interaction code-splitting); `60 FPS` map pan/zoom on mid-tier mobile devices.
3. **Accessibility:** Zero critical/serious axe-core violations; full keyboard operability and `prefers-reduced-motion` compliance.
4. **Privacy:** Explicit opt-in for geolocation; rounded coordinate bucketing option (`~1 km` grid) for privacy-preserving API queries where exact GPS precision is unnecessary.
