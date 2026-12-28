import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertCircle, RotateCcw, X } from "lucide-react";
import type { Location, WeatherBundle } from "../types/weather";
import {
  DEFAULT_LOCATION,
  buildWeatherPath,
  lookupLocationBySlug,
} from "../services/geocoding";
import { useWeatherQuery } from "../hooks/useWeatherQuery";
import { usePreferences } from "../hooks/usePreferences";
import { useGeolocation } from "../hooks/useGeolocation";
import { getTimeOfDayBand } from "../lib/weatherMath";
import { Header } from "../components/Header";
import { CurrentHero } from "../components/CurrentHero";
import { HourlyForecast } from "../components/HourlyForecast";
import { DailyForecastList } from "../components/DailyForecastList";
import { MetricsBento } from "../components/MetricsBento";
import { WeatherSkeleton } from "../components/WeatherSkeleton";

function deriveSkyKey(bundle?: WeatherBundle): string {
  if (!bundle) return "clear-day";
  const { category, isDay } = bundle.current.condition;
  const today = bundle.daily[0];
  const band = getTimeOfDayBand(bundle.current.time, today?.sunrise, today?.sunset);

  if (category === "thunderstorm") return "storm";
  if (category === "rain" || category === "drizzle" || category === "freezing-rain") return "rain";
  if (category === "snow") return "snow";
  if (category === "fog") return "fog";
  if (category === "cloudy") return "cloudy";
  if (band === "dawn") return "dawn";
  if (band === "dusk") return "dusk";
  return isDay ? "clear-day" : "clear-night";
}

function parseLocationFromUrl(
  slug: string | undefined,
  params: URLSearchParams
): Location | null {
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  if (
    params.has("lat") &&
    params.has("lon") &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  ) {
    const name = params.get("name") || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    return {
      id: `url-${lat.toFixed(3)}-${lon.toFixed(3)}`,
      name,
      region: params.get("region") || undefined,
      country: params.get("country") || "",
      countryCode: params.get("cc") || undefined,
      lat,
      lon,
      timezone: "auto",
      slug: slug || `coord-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    };
  }
  return null;
}

export function WeatherPage() {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const { units, updateUnit, applyPreset, theme, setTheme } = usePreferences();

  const initialFromUrl = useMemo(
    () => parseLocationFromUrl(slug, searchParams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [location, setLocation] = useState<Location>(initialFromUrl ?? DEFAULT_LOCATION);

  const selectLocation = useCallback(
    (next: Location) => {
      setLocation(next);
      navigate(buildWeatherPath(next), { replace: false });
    },
    [navigate]
  );

  // Sync browser URL changes (e.g., direct /weather/tokyo-jp or back/forward navigation)
  useEffect(() => {
    const fromParams = parseLocationFromUrl(slug, searchParams);
    if (fromParams) {
      if (
        fromParams.lat.toFixed(3) !== location.lat.toFixed(3) ||
        fromParams.lon.toFixed(3) !== location.lon.toFixed(3)
      ) {
        setLocation(fromParams);
      }
      return;
    }

    if (slug && slug !== location.slug) {
      let cancelled = false;
      lookupLocationBySlug(slug)
        .then((found) => {
          if (!cancelled && found) setLocation(found);
        })
        .catch(() => {
          // Retain current location if slug lookup fails offline
        });
      return () => {
        cancelled = true;
      };
    }
  }, [slug, searchParams, location.lat, location.lon, location.slug]);

  const { data: bundle, isLoading, isFetching, isError, error, refetch } = useWeatherQuery(location);
  const geo = useGeolocation(selectLocation);

  const skyKey = deriveSkyKey(bundle);

  return (
    <div className="app-shell" data-theme={theme} data-sky={skyKey}>
      <div className="app-orb app-orb--1" aria-hidden="true" />
      <div className="app-orb app-orb--2" aria-hidden="true" />

      <div className="app-container">
        <Header
          units={units}
          theme={theme}
          isLocating={geo.isLocating}
          onSelectLocation={selectLocation}
          onLocateMe={geo.locate}
          onUpdateUnit={updateUnit}
          onApplyPreset={applyPreset}
          onThemeChange={setTheme}
        />

        {geo.error && (
          <div className="status-banner" role="alert">
            <span>{geo.error}</span>
            <button
              type="button"
              className="search-clear"
              aria-label="Dismiss location notice"
              onClick={geo.clearError}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {isError && !bundle && (
          <div className="glass-card" style={{ textAlign: "center", padding: "2.5rem" }} role="alert">
            <AlertCircle size={32} style={{ color: "var(--accent-danger)", marginBottom: "0.75rem" }} />
            <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.25rem" }}>
              Unable to load forecast
            </h2>
            <p style={{ color: "var(--text-secondary)", margin: "0 0 1.25rem" }}>
              {error?.message || "Please check your network connection and try again."}
            </p>
            <button type="button" className="icon-btn" onClick={() => void refetch()}>
              <RotateCcw size={15} />
              Retry
            </button>
          </div>
        )}

        {isError && bundle && (
          <div className="status-banner status-banner--error" role="alert">
            <span>Showing cached forecast — refresh failed ({error?.message}).</span>
            <button
              type="button"
              className="icon-btn"
              style={{ height: 30, padding: "0 0.7rem", fontSize: "0.76rem" }}
              onClick={() => void refetch()}
            >
              Retry
            </button>
          </div>
        )}

        {isLoading && !bundle && <WeatherSkeleton />}

        {bundle && (
          <main style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
            <CurrentHero
              bundle={bundle}
              units={units}
              isFetching={isFetching}
              onRefresh={() => void refetch()}
            />

            <div className="dashboard-grid">
              <div className="dashboard-main">
                <HourlyForecast hourly={bundle.hourly} units={units} />
                <MetricsBento bundle={bundle} units={units} />
              </div>

              <DailyForecastList daily={bundle.daily} units={units} />
            </div>
          </main>
        )}

        <footer className="app-footer">
          <span>
            Weather data by{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>{" "}
            with optional edge-proxied fallback.
          </span>
          <span>
            {bundle
              ? `Updated ${new Date(bundle.fetchedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Ready"}
          </span>
        </footer>
      </div>
    </div>
  );
}
