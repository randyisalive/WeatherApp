import { useCallback, useEffect, useState } from "react";
import type { ThemeMode, UnitPreferences } from "../types/weather";
import { DEFAULT_UNITS, IMPERIAL_UNITS, isValidUnitPreferences } from "../lib/units";

const UNITS_KEY = "weatherapp.units.v1";
const THEME_KEY = "weatherapp.theme.v1";

function readStoredUnits(): UnitPreferences {
  try {
    const raw = window.localStorage.getItem(UNITS_KEY);
    if (!raw) return DEFAULT_UNITS;
    const parsed: unknown = JSON.parse(raw);
    return isValidUnitPreferences(parsed) ? parsed : DEFAULT_UNITS;
  } catch {
    return DEFAULT_UNITS;
  }
}

function readStoredTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === "light" || raw === "dark" || raw === "dynamic") return raw;
    return "dynamic";
  } catch {
    return "dynamic";
  }
}

export function usePreferences() {
  const [units, setUnitsState] = useState<UnitPreferences>(readStoredUnits);
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);

  useEffect(() => {
    try {
      window.localStorage.setItem(UNITS_KEY, JSON.stringify(units));
    } catch {
      // Ignore storage quota errors
    }
  }, [units]);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  const updateUnit = useCallback(
    <K extends keyof UnitPreferences>(key: K, value: UnitPreferences[K]) => {
      setUnitsState((prev) => ({ ...prev, [key]: value }));
    },
    []
  );

  const applyPreset = useCallback((preset: "metric" | "imperial") => {
    setUnitsState(preset === "imperial" ? IMPERIAL_UNITS : DEFAULT_UNITS);
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
  }, []);

  return { units, updateUnit, applyPreset, theme, setTheme };
}
