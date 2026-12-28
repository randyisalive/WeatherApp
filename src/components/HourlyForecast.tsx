import { useMemo, useState } from "react";
import { Clock } from "lucide-react";
import type { HourlyPoint, UnitPreferences } from "../types/weather";
import {
  convertTemperature,
  convertWind,
  formatPrecipitation,
  formatTemperature,
  formatWind,
} from "../lib/units";
import { formatHourLabel } from "../lib/weatherMath";
import { WeatherIcon } from "./WeatherIcon";

type MetricTab = "temp" | "precip" | "wind" | "clouds";

interface HourlyForecastProps {
  hourly: HourlyPoint[];
  units: UnitPreferences;
}

const CHART_W = 760;
const CHART_H = 126;
const PAD_X = 16;
const PAD_Y = 18;

export function HourlyForecast({ hourly, units }: HourlyForecastProps) {
  const [tab, setTab] = useState<MetricTab>("temp");
  const [selectedIdx, setSelectedIdx] = useState(0);

  const safeIdx = Math.min(selectedIdx, Math.max(0, hourly.length - 1));
  const activePoint = hourly[safeIdx];

  const series = useMemo(() => {
    const values = hourly.map((h) => {
      switch (tab) {
        case "temp":
          return convertTemperature(h.temperatureC, units.temperature);
        case "precip":
          return h.precipitationProbabilityPct;
        case "wind":
          return convertWind(h.windSpeedKmh, units.wind);
        case "clouds":
          return h.cloudCoverPct;
      }
    });

    const minVal = tab === "precip" || tab === "clouds" ? 0 : Math.min(...values);
    const maxVal =
      tab === "precip" || tab === "clouds" ? 100 : Math.max(...values, minVal + 1);
    const span = Math.max(1, maxVal - minVal);
    const innerW = CHART_W - PAD_X * 2;
    const innerH = CHART_H - PAD_Y * 2;

    const points = values.map((val, i) => {
      const x =
        hourly.length <= 1 ? CHART_W / 2 : PAD_X + (i / (hourly.length - 1)) * innerW;
      const y = PAD_Y + innerH - ((val - minVal) / span) * innerH;
      return { x, y, val };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(" ");

    const areaPath =
      points.length > 0
        ? `${linePath} L ${points[points.length - 1]!.x.toFixed(1)} ${(CHART_H - PAD_Y).toFixed(
            1
          )} L ${points[0]!.x.toFixed(1)} ${(CHART_H - PAD_Y).toFixed(1)} Z`
        : "";

    return { points, linePath, areaPath };
  }, [hourly, tab, units.temperature, units.wind]);

  const strokeColor =
    tab === "temp"
      ? "#fbbf24"
      : tab === "precip"
        ? "#38bdf8"
        : tab === "wind"
          ? "#34d399"
          : "#cbd5e1";

  const selectedPt = series.points[safeIdx];

  const handleSvgPointer = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!hourly.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / Math.max(1, rect.width);
    const idx = Math.round(Math.max(0, Math.min(1, relX)) * (hourly.length - 1));
    setSelectedIdx(idx);
  };

  return (
    <section className="glass-card" aria-label="48-hour forecast">
      <div className="section-header">
        <h2 className="section-title">
          <Clock size={14} aria-hidden="true" />
          48-Hour Forecast
        </h2>
        <div className="tab-pills" role="tablist" aria-label="Hourly metric">
          {(
            [
              ["temp", "Temp"],
              ["precip", "Precip"],
              ["wind", "Wind"],
              ["clouds", "Clouds"],
            ] as Array<[MetricTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`tab-pill${tab === key ? " is-active" : ""}`}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {activePoint && (
        <div className="hourly-readout">
          <span>
            <strong>{formatHourLabel(activePoint.time, safeIdx === 0)}</strong> —{" "}
            {activePoint.condition.label}
          </span>
          <span style={{ display: "inline-flex", gap: "0.9rem", flexWrap: "wrap" }}>
            <span>
              Temp:{" "}
              <strong>{formatTemperature(activePoint.temperatureC, units.temperature)}</strong>
            </span>
            <span>
              Feels: <strong>{formatTemperature(activePoint.feelsLikeC, units.temperature)}</strong>
            </span>
            <span>
              Rain: <strong>{Math.round(activePoint.precipitationProbabilityPct)}%</strong> (
              {formatPrecipitation(activePoint.precipitationMm, units.precipitation)})
            </span>
            <span>
              Wind: <strong>{formatWind(activePoint.windSpeedKmh, units.wind)}</strong>
            </span>
          </span>
        </div>
      )}

      <div className="hourly-chart-wrap">
        <svg
          className="hourly-chart-svg"
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`48-hour ${tab} trend chart`}
          onMouseMove={handleSvgPointer}
          onClick={handleSvgPointer}
        >
          <defs>
            <linearGradient id={`hourly-grad-${tab}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.38" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          <path d={series.areaPath} fill={`url(#hourly-grad-${tab})`} />
          <path
            d={series.linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {selectedPt && (
            <g>
              <line
                x1={selectedPt.x}
                y1={PAD_Y - 6}
                x2={selectedPt.x}
                y2={CHART_H - PAD_Y + 4}
                stroke="rgba(255,255,255,0.35)"
                strokeDasharray="3 3"
                strokeWidth="1.2"
              />
              <circle
                cx={selectedPt.x}
                cy={selectedPt.y}
                r="5.5"
                fill={strokeColor}
                stroke="#0f172a"
                strokeWidth="2"
              />
            </g>
          )}
        </svg>
      </div>

      <div className="hourly-strip" role="list" aria-label="Hourly timeline">
        {hourly.map((point, idx) => (
          <button
            key={point.time}
            type="button"
            role="listitem"
            className={`hour-item${idx === safeIdx ? " is-selected" : ""}`}
            onClick={() => setSelectedIdx(idx)}
          >
            <span className="hour-item-time">{formatHourLabel(point.time, idx === 0)}</span>
            <WeatherIcon
              category={point.condition.category}
              isDay={point.condition.isDay}
              size={28}
              label={point.condition.label}
            />
            <span className="hour-item-temp">
              {tab === "wind"
                ? formatWind(point.windSpeedKmh, units.wind)
                : tab === "clouds"
                  ? `${Math.round(point.cloudCoverPct)}%`
                  : formatTemperature(point.temperatureC, units.temperature)}
            </span>
            <span className="hour-item-precip">
              {point.precipitationProbabilityPct >= 10
                ? `${Math.round(point.precipitationProbabilityPct)}%`
                : ""}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
