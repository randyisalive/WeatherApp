import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Compass,
  Droplets,
  Eye,
  Gauge,
  Sun,
  Sunrise,
} from "lucide-react";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import {
  degreesToCompass,
  formatDistance,
  formatPressure,
  formatTemperature,
  formatWind,
} from "../lib/units";
import {
  formatClockTime,
  formatDaylightDelta,
  formatDuration,
  getDewPointComfort,
  getMoonPhase,
  getUvCategory,
  getVisibilityLabel,
} from "../lib/weatherMath";

interface MetricsBentoProps {
  bundle: WeatherBundle;
  units: UnitPreferences;
}

function toMinutes(iso: string): number {
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) return 720;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatMinutesAsClock(totalMin: number): string {
  const norm = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = String(Math.floor(norm / 60)).padStart(2, "0");
  const m = String(norm % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function MetricsBento({ bundle, units }: MetricsBentoProps) {
  const { current, hourly, daily } = bundle;
  const today = daily[0];
  const uv = getUvCategory(current.uvIndex);
  const uvHours = hourly.slice(0, 12);
  const uvMaxChart = Math.max(11, ...uvHours.map((h) => h.uvIndex));
  const uvPoints = uvHours
    .map((h, i) => {
      const x = 6 + (i / Math.max(1, uvHours.length - 1)) * 148;
      const y = 44 - (h.uvIndex / uvMaxChart) * 36;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const pressureRatio = Math.max(0, Math.min(1, (current.pressureHpa - 965) / 80));
  const pressureAngleDeg = -125 + pressureRatio * 250;

  const moon = getMoonPhase(new Date());
  const sunriseMin = today ? toMinutes(today.sunrise) : 360;
  const sunsetMin = today ? toMinutes(today.sunset) : 1080;
  const nowMin = toMinutes(current.time);
  const sunProgress = Math.max(
    0,
    Math.min(1, (nowMin - sunriseMin) / Math.max(1, sunsetMin - sunriseMin))
  );
  const sunArcAngle = Math.PI * (1 - sunProgress);
  const sunX = 110 + Math.cos(sunArcAngle) * 86;
  const sunY = 92 - Math.sin(sunArcAngle) * 72;
  const isDaylight = nowMin >= sunriseMin && nowMin <= sunsetMin;

  return (
    <section aria-label="Atmospheric metrics" className="bento-grid">
      {/* UV Index */}
      <article className="glass-card bento-card">
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h3 className="section-title">
            <Sun size={13} aria-hidden="true" />
            UV Index
          </h3>
          <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>{uv.label}</span>
        </div>
        <div>
          <div className="bento-value">{current.uvIndex.toFixed(1)}</div>
          <svg
            viewBox="0 0 160 50"
            style={{ width: "100%", height: 50, marginTop: 8 }}
            role="img"
            aria-label="12-hour UV exposure curve"
          >
            <line x1="6" y1="44" x2="154" y2="44" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
            <polyline
              points={uvPoints}
              fill="none"
              stroke="var(--accent-warm)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="bento-sub" style={{ margin: 0 }}>
          {uv.advice}
        </p>
      </article>

      {/* Wind Compass */}
      <article className="glass-card bento-card">
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h3 className="section-title">
            <Compass size={13} aria-hidden="true" />
            Wind Compass
          </h3>
          <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>
            {degreesToCompass(current.windDirectionDeg)} ({Math.round(current.windDirectionDeg)}°)
          </span>
        </div>
        <div className="bento-visual" style={{ gap: "1rem", justifyContent: "space-between" }}>
          <div>
            <div className="bento-value">{formatWind(current.windSpeedKmh, units.wind)}</div>
            <div className="bento-sub" style={{ marginTop: 4 }}>
              Gusts {formatWind(current.windGustKmh, units.wind)}
            </div>
          </div>
          <svg width="86" height="86" viewBox="0 0 90 90" role="img" aria-label={`Wind from ${degreesToCompass(current.windDirectionDeg)}`}>
            <circle cx="45" cy="45" r="38" fill="none" stroke="var(--surface-border-strong)" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x="45" y="13" textAnchor="middle" fill="var(--text-muted)" fontSize="9" fontWeight="700">N</text>
            <text x="79" y="48" textAnchor="middle" fill="var(--text-muted)" fontSize="9" fontWeight="700">E</text>
            <text x="45" y="85" textAnchor="middle" fill="var(--text-muted)" fontSize="9" fontWeight="700">S</text>
            <text x="11" y="48" textAnchor="middle" fill="var(--text-muted)" fontSize="9" fontWeight="700">W</text>
            <g transform={`rotate(${current.windDirectionDeg} 45 45)`}>
              <polygon points="45,18 50,45 45,39 40,45" fill="var(--accent)" />
              <line x1="45" y1="45" x2="45" y2="66" stroke="var(--text-muted)" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx="45" cy="45" r="4" fill="var(--text-primary)" />
            </g>
          </svg>
        </div>
      </article>

      {/* Barometric Pressure */}
      <article className="glass-card bento-card">
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h3 className="section-title">
            <Gauge size={13} aria-hidden="true" />
            Pressure
          </h3>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              fontSize: "0.75rem",
              fontWeight: 700,
              textTransform: "capitalize",
            }}
          >
            {current.pressureTrend === "rising" && <ArrowUpRight size={14} aria-hidden="true" />}
            {current.pressureTrend === "falling" && <ArrowDownRight size={14} aria-hidden="true" />}
            {current.pressureTrend === "steady" && <ArrowRight size={14} aria-hidden="true" />}
            {current.pressureTrend}
          </span>
        </div>
        <div className="bento-visual" style={{ flexDirection: "column", gap: 4 }}>
          <svg width="150" height="78" viewBox="0 0 150 78" role="img" aria-label={`Barometric pressure ${formatPressure(current.pressureHpa, units.pressure)}`}>
            <path
              d="M 22 68 A 53 53 0 1 1 128 68"
              fill="none"
              stroke="var(--surface-border-strong)"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M 22 68 A 53 53 0 1 1 128 68"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray="215"
              strokeDashoffset={String(215 - pressureRatio * 215)}
            />
            <g transform={`rotate(${pressureAngleDeg} 75 62)`}>
              <line x1="75" y1="62" x2="75" y2="22" stroke="var(--text-primary)" strokeWidth="2.5" strokeLinecap="round" />
            </g>
            <circle cx="75" cy="62" r="4.5" fill="var(--text-primary)" />
          </svg>
          <div className="bento-value" style={{ fontSize: "1.45rem" }}>
            {formatPressure(current.pressureHpa, units.pressure)}
          </div>
        </div>
      </article>

      {/* Humidity & Dew Point */}
      <article className="glass-card bento-card">
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h3 className="section-title">
            <Droplets size={13} aria-hidden="true" />
            Humidity &amp; Dew Point
          </h3>
        </div>
        <div>
          <div className="bento-value">{Math.round(current.humidityPct)}%</div>
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: "var(--surface-strong)",
              overflow: "hidden",
              marginTop: 12,
            }}
            aria-hidden="true"
          >
            <div
              style={{
                width: `${Math.min(100, Math.max(4, current.humidityPct))}%`,
                height: "100%",
                borderRadius: 999,
                background: "linear-gradient(90deg, #38bdf8, #818cf8)",
              }}
            />
          </div>
        </div>
        <p className="bento-sub" style={{ margin: 0 }}>
          Dew point {formatTemperature(current.dewPointC, units.temperature)} —{" "}
          {getDewPointComfort(current.dewPointC)}.
        </p>
      </article>

      {/* Visibility */}
      <article className="glass-card bento-card">
        <div className="section-header" style={{ marginBottom: 0 }}>
          <h3 className="section-title">
            <Eye size={13} aria-hidden="true" />
            Visibility
          </h3>
          <span style={{ fontSize: "0.75rem", fontWeight: 700 }}>
            {getVisibilityLabel(current.visibilityKm)}
          </span>
        </div>
        <div>
          <div className="bento-value">{formatDistance(current.visibilityKm, units.distance)}</div>
          <div className="bento-sub" style={{ marginTop: 8 }}>
            Cloud cover: {Math.round(current.cloudCoverPct)}%
          </div>
        </div>
        <p className="bento-sub" style={{ margin: 0 }}>
          {current.visibilityKm >= 10
            ? "Unobstructed horizontal visibility for road and outdoor travel."
            : "Reduced visibility; allow extra margin when driving or cycling."}
        </p>
      </article>

      {/* Solar & Lunar Tracker */}
      {today && (
        <article className="glass-card bento-card bento-card--wide">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <h3 className="section-title">
              <Sunrise size={13} aria-hidden="true" />
              Solar &amp; Lunar Tracker
            </h3>
            <span style={{ fontSize: "0.76rem", color: "var(--text-secondary)" }}>
              {formatDuration(today.daylightDurationSec)} daylight (
              {formatDaylightDelta(today.daylightDeltaSec)})
            </span>
          </div>

          <div className="solar-grid">
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <svg
                viewBox="0 0 220 112"
                style={{ width: "100%", maxWidth: 310, height: "auto" }}
                role="img"
                aria-label={`Sunrise at ${formatClockTime(today.sunrise)}, sunset at ${formatClockTime(today.sunset)}`}
              >
                <path
                  d="M 24 92 A 86 72 0 0 1 196 92"
                  fill="none"
                  stroke="var(--surface-border-strong)"
                  strokeWidth="2.5"
                  strokeDasharray="4 4"
                />
                <line
                  x1="12"
                  y1="92"
                  x2="208"
                  y2="92"
                  stroke="var(--surface-border)"
                  strokeWidth="1.5"
                />
                {isDaylight && (
                  <g>
                    <circle cx={sunX} cy={sunY} r="10" fill="rgba(251, 191, 36, 0.25)" />
                    <circle cx={sunX} cy={sunY} r="5.5" fill="#fbbf24" />
                  </g>
                )}
                <text x="24" y="107" textAnchor="middle" fill="var(--text-muted)" fontSize="9.5">
                  {formatClockTime(today.sunrise)}
                </text>
                <text x="196" y="107" textAnchor="middle" fill="var(--text-muted)" fontSize="9.5">
                  {formatClockTime(today.sunset)}
                </text>
              </svg>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div className="solar-times">
                <div className="solar-stat">
                  <div className="solar-stat-label">Sunrise</div>
                  <div className="solar-stat-value">{formatClockTime(today.sunrise)}</div>
                </div>
                <div className="solar-stat">
                  <div className="solar-stat-label">Sunset</div>
                  <div className="solar-stat-value">{formatClockTime(today.sunset)}</div>
                </div>
                <div className="solar-stat">
                  <div className="solar-stat-label">Golden Hour AM</div>
                  <div className="solar-stat-value">
                    {formatMinutesAsClock(sunriseMin)} – {formatMinutesAsClock(sunriseMin + 55)}
                  </div>
                </div>
                <div className="solar-stat">
                  <div className="solar-stat-label">Golden Hour PM</div>
                  <div className="solar-stat-value">
                    {formatMinutesAsClock(sunsetMin - 55)} – {formatMinutesAsClock(sunsetMin)}
                  </div>
                </div>
              </div>

              <div className="moon-row">
                <svg width="36" height="36" viewBox="0 0 40 40" role="img" aria-label={moon.name}>
                  <circle cx="20" cy="20" r="15" fill="rgba(148,163,184,0.22)" stroke="var(--surface-border-strong)" strokeWidth="1" />
                  <path
                    d={
                      moon.phase < 0.5
                        ? `M 20 5 A 15 15 0 0 1 20 35 A ${Math.max(0.5, Math.abs(Math.cos(moon.phase * Math.PI * 2)) * 15).toFixed(1)} 15 0 0 ${moon.phase < 0.25 ? 0 : 1} 20 5 Z`
                        : `M 20 5 A 15 15 0 0 0 20 35 A ${Math.max(0.5, Math.abs(Math.cos(moon.phase * Math.PI * 2)) * 15).toFixed(1)} 15 0 0 ${moon.phase > 0.75 ? 1 : 0} 20 5 Z`
                    }
                    fill="#e2e8f0"
                  />
                </svg>
                <div>
                  <div style={{ fontSize: "0.9rem", fontWeight: 600 }}>{moon.name}</div>
                  <div style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                    {moon.illuminationPct}% illuminated tonight
                  </div>
                </div>
              </div>
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
