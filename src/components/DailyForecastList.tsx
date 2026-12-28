import { useEffect, useState } from "react";
import { CalendarDays, Droplets, X } from "lucide-react";
import type { DailyForecast, UnitPreferences } from "../types/weather";
import {
  degreesToCompass,
  formatPrecipitation,
  formatTemperature,
  formatWind,
} from "../lib/units";
import {
  formatClockTime,
  formatDayLabel,
  formatDaylightDelta,
  formatDuration,
  getUvCategory,
} from "../lib/weatherMath";
import { WeatherIcon } from "./WeatherIcon";

interface DailyForecastListProps {
  daily: DailyForecast[];
  units: UnitPreferences;
}

export function DailyForecastList({ daily, units }: DailyForecastListProps) {
  const [selectedDay, setSelectedDay] = useState<{ day: DailyForecast; index: number } | null>(
    null
  );

  useEffect(() => {
    if (!selectedDay) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedDay(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedDay]);

  const globalMin = Math.min(...daily.map((d) => d.tempMinC));
  const globalMax = Math.max(...daily.map((d) => d.tempMaxC));
  const span = Math.max(1, globalMax - globalMin);

  return (
    <>
      <section className="glass-card" aria-label="14-day extended forecast">
        <div className="section-header">
          <h2 className="section-title">
            <CalendarDays size={14} aria-hidden="true" />
            {daily.length}-Day Forecast
          </h2>
          <span style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
            Tap a day for breakdown
          </span>
        </div>

        <div className="daily-list">
          {daily.map((day, idx) => {
            const label = formatDayLabel(day.date, idx);
            const leftPct = ((day.tempMinC - globalMin) / span) * 100;
            const widthPct = Math.max(6, ((day.tempMaxC - day.tempMinC) / span) * 100);

            return (
              <button
                key={day.date}
                type="button"
                className="daily-row"
                onClick={() => setSelectedDay({ day, index: idx })}
                aria-label={`${label.short} ${label.date}: ${day.condition.label}, low ${formatTemperature(day.tempMinC, units.temperature)}, high ${formatTemperature(day.tempMaxC, units.temperature)}`}
              >
                <span>
                  <span className="daily-day-name">{label.short}</span>
                  <span className="daily-day-date">{label.date}</span>
                </span>

                <WeatherIcon
                  category={day.condition.category}
                  isDay
                  size={28}
                  label={day.condition.label}
                />

                <span className="daily-precip">
                  {day.precipitationProbabilityPct >= 10 ? (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
                      <Droplets size={11} aria-hidden="true" />
                      {Math.round(day.precipitationProbabilityPct)}%
                    </span>
                  ) : (
                    ""
                  )}
                </span>

                <div className="daily-range-wrap">
                  <span className="daily-temp-low">
                    {formatTemperature(day.tempMinC, units.temperature, { includeSymbol: false })}°
                  </span>
                  <div className="daily-range-track" aria-hidden="true">
                    <div
                      className="daily-range-fill"
                      style={{
                        left: `${leftPct.toFixed(1)}%`,
                        width: `${widthPct.toFixed(1)}%`,
                      }}
                    />
                  </div>
                  <span className="daily-temp-high">
                    {formatTemperature(day.tempMaxC, units.temperature, { includeSymbol: false })}°
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {selectedDay && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Daily forecast breakdown"
          onClick={() => setSelectedDay(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
                <WeatherIcon
                  category={selectedDay.day.condition.category}
                  isDay
                  size={48}
                  label={selectedDay.day.condition.label}
                />
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.25rem" }}>
                    {formatDayLabel(selectedDay.day.date, selectedDay.index).short} —{" "}
                    {formatDayLabel(selectedDay.day.date, selectedDay.index).date}
                  </h3>
                  <span style={{ fontSize: "0.88rem", color: "var(--popover-muted)" }}>
                    {selectedDay.day.condition.label}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn icon-btn--square"
                aria-label="Close breakdown"
                onClick={() => setSelectedDay(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="modal-grid">
              <div className="modal-stat">
                <div className="modal-stat-label">Day / Night Temp</div>
                <div className="modal-stat-value">
                  {formatTemperature(selectedDay.day.tempMaxC, units.temperature)} /{" "}
                  {formatTemperature(selectedDay.day.tempMinC, units.temperature)}
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Feels Like Range</div>
                <div className="modal-stat-value">
                  {formatTemperature(selectedDay.day.feelsLikeMaxC, units.temperature)} /{" "}
                  {formatTemperature(selectedDay.day.feelsLikeMinC, units.temperature)}
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Precipitation</div>
                <div className="modal-stat-value">
                  {Math.round(selectedDay.day.precipitationProbabilityPct)}% •{" "}
                  {formatPrecipitation(selectedDay.day.precipitationMm, units.precipitation)}
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Peak Wind / Gust</div>
                <div className="modal-stat-value">
                  {formatWind(selectedDay.day.windSpeedMaxKmh, units.wind)} /{" "}
                  {formatWind(selectedDay.day.windGustMaxKmh, units.wind)} (
                  {degreesToCompass(selectedDay.day.windDirectionDominantDeg)})
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">UV Index Peak</div>
                <div className="modal-stat-value">
                  {selectedDay.day.uvIndexMax.toFixed(1)} (
                  {getUvCategory(selectedDay.day.uvIndexMax).label})
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Daylight</div>
                <div className="modal-stat-value">
                  {formatDuration(selectedDay.day.daylightDurationSec)}
                </div>
                <div style={{ fontSize: "0.72rem", color: "var(--popover-muted)" }}>
                  {formatDaylightDelta(selectedDay.day.daylightDeltaSec)}
                </div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Sunrise</div>
                <div className="modal-stat-value">{formatClockTime(selectedDay.day.sunrise)}</div>
              </div>
              <div className="modal-stat">
                <div className="modal-stat-label">Sunset</div>
                <div className="modal-stat-value">{formatClockTime(selectedDay.day.sunset)}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
