import { useEffect, useRef, useState } from "react";
import { CloudSun, Compass, Loader2, Moon, SlidersHorizontal, Sparkles, Sun } from "lucide-react";
import type {
  DistanceUnit,
  Location,
  PrecipitationUnit,
  PressureUnit,
  TemperatureUnit,
  ThemeMode,
  UnitPreferences,
  WindUnit,
} from "../types/weather";
import { LocationSearch } from "./LocationSearch";

interface HeaderProps {
  units: UnitPreferences;
  theme: ThemeMode;
  isLocating: boolean;
  onSelectLocation: (loc: Location) => void;
  onLocateMe: () => void;
  onUpdateUnit: <K extends keyof UnitPreferences>(key: K, value: UnitPreferences[K]) => void;
  onApplyPreset: (preset: "metric" | "imperial") => void;
  onThemeChange: (mode: ThemeMode) => void;
}

const TEMP_OPTIONS: TemperatureUnit[] = ["C", "F", "K"];
const WIND_OPTIONS: Array<{ value: WindUnit; label: string }> = [
  { value: "kmh", label: "km/h" },
  { value: "mph", label: "mph" },
  { value: "ms", label: "m/s" },
  { value: "kn", label: "kt" },
  { value: "beaufort", label: "Bft" },
];
const PRECIP_OPTIONS: PrecipitationUnit[] = ["mm", "in"];
const PRESSURE_OPTIONS: PressureUnit[] = ["hPa", "inHg", "mmHg"];
const DISTANCE_OPTIONS: DistanceUnit[] = ["km", "mi", "nmi"];

export function Header({
  units,
  theme,
  isLocating,
  onSelectLocation,
  onLocateMe,
  onUpdateUnit,
  onApplyPreset,
  onThemeChange,
}: HeaderProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    }
    if (settingsOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [settingsOpen]);

  const cycleTheme = () => {
    const next: ThemeMode = theme === "dynamic" ? "dark" : theme === "dark" ? "light" : "dynamic";
    onThemeChange(next);
  };

  return (
    <header className="top-header">
      <a href="#/" className="brand" aria-label="Cirrus Weather home">
        <span className="brand-badge">
          <CloudSun size={18} aria-hidden="true" />
        </span>
        <span>Cirrus Weather</span>
        <span className="brand-version">v1.0.0</span>
      </a>

      <div className="header-controls">
        <LocationSearch onSelect={onSelectLocation} />

        <button
          type="button"
          className="icon-btn"
          onClick={onLocateMe}
          disabled={isLocating}
          aria-label="Use current location"
          title="Use current GPS location"
        >
          {isLocating ? (
            <Loader2 size={16} aria-hidden="true" style={{ animation: "spin 1s linear infinite" }} />
          ) : (
            <Compass size={16} aria-hidden="true" />
          )}
          <span className="hide-mobile">Locate</span>
        </button>

        <button
          type="button"
          className="icon-btn icon-btn--square"
          onClick={cycleTheme}
          aria-label={`Theme: ${theme}. Click to switch.`}
          title={`Theme: ${theme} (click to cycle)`}
        >
          {theme === "dynamic" ? (
            <Sparkles size={16} aria-hidden="true" />
          ) : theme === "dark" ? (
            <Moon size={16} aria-hidden="true" />
          ) : (
            <Sun size={16} aria-hidden="true" />
          )}
        </button>

        <div className="popover-anchor" ref={popoverRef}>
          <button
            type="button"
            className={`icon-btn${settingsOpen ? " icon-btn--active" : ""}`}
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-expanded={settingsOpen}
            aria-label="Unit and theme settings"
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>°{units.temperature}</span>
          </button>

          {settingsOpen && (
            <div className="settings-popover" role="dialog" aria-label="Units and theme">
              <div className="popover-row">
                <div className="popover-row-header">
                  <span>Quick Preset</span>
                </div>
                <div className="preset-row">
                  <div className="segmented" style={{ flex: 1 }}>
                    <button
                      type="button"
                      className={units.temperature === "C" && units.wind === "kmh" ? "is-selected" : ""}
                      onClick={() => onApplyPreset("metric")}
                    >
                      Metric
                    </button>
                    <button
                      type="button"
                      className={units.temperature === "F" && units.wind === "mph" ? "is-selected" : ""}
                      onClick={() => onApplyPreset("imperial")}
                    >
                      Imperial
                    </button>
                  </div>
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Temperature</span>
                <div className="segmented">
                  {TEMP_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={units.temperature === t ? "is-selected" : ""}
                      onClick={() => onUpdateUnit("temperature", t)}
                    >
                      {t === "K" ? "K" : `°${t}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Wind Speed</span>
                <div className="segmented">
                  {WIND_OPTIONS.map((w) => (
                    <button
                      key={w.value}
                      type="button"
                      className={units.wind === w.value ? "is-selected" : ""}
                      onClick={() => onUpdateUnit("wind", w.value)}
                    >
                      {w.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Precipitation</span>
                <div className="segmented">
                  {PRECIP_OPTIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={units.precipitation === p ? "is-selected" : ""}
                      onClick={() => onUpdateUnit("precipitation", p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Pressure</span>
                <div className="segmented">
                  {PRESSURE_OPTIONS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={units.pressure === p ? "is-selected" : ""}
                      onClick={() => onUpdateUnit("pressure", p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Distance</span>
                <div className="segmented">
                  {DISTANCE_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={units.distance === d ? "is-selected" : ""}
                      onClick={() => onUpdateUnit("distance", d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="popover-row">
                <span className="popover-row-header">Appearance</span>
                <div className="segmented">
                  {(["dynamic", "light", "dark"] as ThemeMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={theme === m ? "is-selected" : ""}
                      onClick={() => onThemeChange(m)}
                      style={{ textTransform: "capitalize" }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
