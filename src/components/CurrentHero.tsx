import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, CloudRain, Droplets, RefreshCw, Thermometer, Wind } from "lucide-react";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import {
  degreesToCompass,
  formatPrecipitation,
  formatTemperature,
  formatWind,
} from "../lib/units";
import { formatLiveTime } from "../lib/weatherMath";
import { WeatherIcon } from "./WeatherIcon";

interface CurrentHeroProps {
  bundle: WeatherBundle;
  units: UnitPreferences;
  isFetching: boolean;
  onRefresh: () => void;
}

export function CurrentHero({ bundle, units, isFetching, onRefresh }: CurrentHeroProps) {
  const { location, current, daily } = bundle;
  const today = daily[0];
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const liveClock = formatLiveTime(location.timezone, now);
  const regionLine = [location.region, location.country].filter(Boolean).join(", ");
  const feelsDelta = Math.round(current.feelsLikeC - current.temperatureC);

  return (
    <section className="glass-card hero-card" aria-label="Current weather conditions">
      <div>
        <div className="hero-location">
          <h1 className="hero-city">{location.name}</h1>
          {regionLine && <span className="hero-region">{regionLine}</span>}
        </div>
        <div className="hero-time">
          <span>{liveClock}</span>
          <span aria-hidden="true">•</span>
          <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.78rem" }}>
            {location.lat.toFixed(2)}°, {location.lon.toFixed(2)}°
          </span>
        </div>

        <div className="hero-temp-row">
          <WeatherIcon
            category={current.condition.category}
            isDay={current.condition.isDay}
            size={84}
            label={current.condition.label}
          />
          <div className="hero-temp">
            {formatTemperature(current.temperatureC, units.temperature)}
          </div>
          <div className="hero-condition-stack">
            <span className="hero-condition">{current.condition.label}</span>
            {today && (
              <span className="hero-subline" style={{ display: "inline-flex", gap: "0.65rem" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                  <ArrowUp size={13} aria-hidden="true" />
                  {formatTemperature(today.tempMaxC, units.temperature)}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                  <ArrowDown size={13} aria-hidden="true" />
                  {formatTemperature(today.tempMinC, units.temperature)}
                </span>
              </span>
            )}
          </div>
        </div>
      </div>

      <div>
        <div className="hero-pills">
          <div className="hero-pill">
            <span className="hero-pill-label">
              <Thermometer size={12} aria-hidden="true" />
              Feels Like
            </span>
            <span className="hero-pill-value">
              {formatTemperature(current.feelsLikeC, units.temperature)}
            </span>
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
              {Math.abs(feelsDelta) <= 1
                ? "Close to actual"
                : feelsDelta > 0
                  ? "Warmer due to humidity"
                  : "Cooler with wind"}
            </span>
          </div>

          <div className="hero-pill">
            <span className="hero-pill-label">
              <Wind size={12} aria-hidden="true" />
              Wind
            </span>
            <span className="hero-pill-value">{formatWind(current.windSpeedKmh, units.wind)}</span>
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
              {degreesToCompass(current.windDirectionDeg)} • Gusts{" "}
              {formatWind(current.windGustKmh, units.wind)}
            </span>
          </div>

          <div className="hero-pill">
            <span className="hero-pill-label">
              <Droplets size={12} aria-hidden="true" />
              Humidity
            </span>
            <span className="hero-pill-value">{Math.round(current.humidityPct)}%</span>
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
              Dew point {formatTemperature(current.dewPointC, units.temperature)}
            </span>
          </div>

          <div className="hero-pill">
            <span className="hero-pill-label">
              <CloudRain size={12} aria-hidden="true" />
              Precipitation
            </span>
            <span className="hero-pill-value">
              {formatPrecipitation(current.precipitationMm, units.precipitation)}
            </span>
            <span style={{ fontSize: "0.74rem", color: "var(--text-muted)" }}>
              Cloud cover {Math.round(current.cloudCoverPct)}%
            </span>
          </div>
        </div>

        <div className="hero-meta-bar">
          <span className="provider-badge">
            {bundle.provider === "open-meteo" ? "Open-Meteo" : "WeatherAPI Proxy"}
          </span>
          <button
            type="button"
            className="icon-btn"
            style={{ height: 28, padding: "0 0.65rem", fontSize: "0.72rem" }}
            onClick={onRefresh}
            disabled={isFetching}
            aria-label="Refresh weather data"
          >
            <RefreshCw
              size={12}
              aria-hidden="true"
              style={isFetching ? { animation: "spin 1s linear infinite" } : undefined}
            />
            {isFetching ? "Updating" : "Refresh"}
          </button>
        </div>
      </div>
    </section>
  );
}
