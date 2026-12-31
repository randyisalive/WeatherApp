import { useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Popover,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import ExploreRoundedIcon from "@mui/icons-material/ExploreRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import WbCloudyRoundedIcon from "@mui/icons-material/WbCloudyRounded";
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
import { glassButtonSx, resolveWeatherTokens } from "../theme/weatherTheme";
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
  const muiTheme = useTheme();
  const tokens = resolveWeatherTokens(muiTheme);
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const settingsOpen = Boolean(anchorEl);

  const cycleTheme = () => {
    const next: ThemeMode = theme === "dynamic" ? "dark" : theme === "dark" ? "light" : "dynamic";
    onThemeChange(next);
  };

  const segmentedSx = {
    width: "100%",
    backgroundColor: "rgba(148, 163, 184, 0.14)",
    borderRadius: "8px",
    p: "2px",
    gap: "2px",
    "& .MuiToggleButtonGroup-grouped": {
      flex: 1,
      border: "none",
      borderRadius: "6px !important",
      m: 0,
      py: 0.45,
      px: 0.5,
      color: tokens.popoverText,
      fontSize: "0.76rem",
      fontWeight: 600,
      textTransform: "none",
      whiteSpace: "nowrap",
      "&:hover": {
        backgroundColor: "rgba(148, 163, 184, 0.18)",
      },
      "&.Mui-selected": {
        backgroundColor: "rgba(56, 189, 248, 0.26)",
        color: tokens.popoverText,
        boxShadow: "inset 0 0 0 1px rgba(56, 189, 248, 0.45)",
        "&:hover": {
          backgroundColor: "rgba(56, 189, 248, 0.34)",
        },
      },
    },
  };

  const labelSx = {
    fontSize: "0.72rem",
    fontWeight: 700,
    textTransform: "uppercase" as const,
    letterSpacing: "0.06em",
    color: tokens.popoverMuted,
    mb: 0.5,
  };

  const activePreset =
    units.temperature === "C" && units.wind === "kmh"
      ? "metric"
      : units.temperature === "F" && units.wind === "mph"
        ? "imperial"
        : null;

  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1.5,
        flexWrap: "wrap",
        position: "relative",
        zIndex: 30,
      }}
    >
      <Box
        component="a"
        href="#/"
        aria-label="Cirrus Weather home"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 1,
          textDecoration: "none",
          color: tokens.textPrimary,
          fontWeight: 700,
          fontSize: "1.05rem",
          letterSpacing: "-0.02em",
          whiteSpace: "nowrap",
        }}
      >
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: "10px",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: tokens.surfaceStrong,
            border: `1px solid ${tokens.surfaceBorder}`,
          }}
        >
          <WbCloudyRoundedIcon sx={{ fontSize: 19 }} aria-hidden="true" />
        </Box>
        <Typography component="span" sx={{ fontWeight: 700, fontSize: "1.05rem" }}>
          Cirrus Weather
        </Typography>
        <Chip
          label="v1.0.0"
          size="small"
          variant="outlined"
          sx={{
            height: 22,
            fontSize: "0.68rem",
            color: tokens.textMuted,
            borderColor: tokens.surfaceBorder,
          }}
        />
      </Box>

      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: "center", flex: 1, justifyContent: "flex-end", minWidth: 260 }}
      >
        <LocationSearch onSelect={onSelectLocation} />

        <Tooltip title="Use current GPS location">
          <span>
            <Button
              onClick={onLocateMe}
              disabled={isLocating}
              aria-label="Use current location"
              sx={glassButtonSx(muiTheme)}
              startIcon={
                isLocating ? (
                  <CircularProgress size={14} color="inherit" aria-hidden="true" />
                ) : (
                  <ExploreRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
                )
              }
            >
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                Locate
              </Box>
            </Button>
          </span>
        </Tooltip>

        <Tooltip title={`Theme: ${theme} (click to cycle)`}>
          <IconButton
            onClick={cycleTheme}
            aria-label={`Theme: ${theme}. Click to switch.`}
            sx={{
              ...glassButtonSx(muiTheme),
              width: 40,
              px: 0,
            }}
          >
            {theme === "dynamic" ? (
              <AutoAwesomeRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
            ) : theme === "dark" ? (
              <DarkModeRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
            ) : (
              <LightModeRoundedIcon sx={{ fontSize: 18 }} aria-hidden="true" />
            )}
          </IconButton>
        </Tooltip>

        <Button
          onClick={(e) => setAnchorEl((prev) => (prev ? null : e.currentTarget))}
          aria-expanded={settingsOpen}
          aria-label="Unit and theme settings"
          startIcon={<TuneRoundedIcon sx={{ fontSize: 17 }} aria-hidden="true" />}
          sx={{
            ...glassButtonSx(muiTheme),
            ...(settingsOpen
              ? {
                  backgroundColor: tokens.surfaceStrong,
                  borderColor: tokens.surfaceBorderStrong,
                }
              : {}),
          }}
        >
          °{units.temperature}
        </Button>

        <Popover
          open={settingsOpen}
          anchorEl={anchorEl}
          onClose={() => setAnchorEl(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{
            paper: {
              role: "dialog",
              "aria-label": "Units and theme",
              sx: {
                mt: 1,
                width: 310,
                maxWidth: "calc(100vw - 2rem)",
                p: 2,
              },
            },
          }}
        >
          <Stack spacing={1.75}>
            <Box>
              <Typography sx={labelSx}>Quick Preset</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={activePreset}
                onChange={(_, val: "metric" | "imperial" | null) => {
                  if (val) onApplyPreset(val);
                }}
                sx={segmentedSx}
              >
                <ToggleButton value="metric">Metric</ToggleButton>
                <ToggleButton value="imperial">Imperial</ToggleButton>
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Temperature</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={units.temperature}
                onChange={(_, val: TemperatureUnit | null) => {
                  if (val) onUpdateUnit("temperature", val);
                }}
                sx={segmentedSx}
              >
                {TEMP_OPTIONS.map((t) => (
                  <ToggleButton key={t} value={t}>
                    {t === "K" ? "K" : `°${t}`}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Wind Speed</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={units.wind}
                onChange={(_, val: WindUnit | null) => {
                  if (val) onUpdateUnit("wind", val);
                }}
                sx={segmentedSx}
              >
                {WIND_OPTIONS.map((w) => (
                  <ToggleButton key={w.value} value={w.value}>
                    {w.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Precipitation</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={units.precipitation}
                onChange={(_, val: PrecipitationUnit | null) => {
                  if (val) onUpdateUnit("precipitation", val);
                }}
                sx={segmentedSx}
              >
                {PRECIP_OPTIONS.map((p) => (
                  <ToggleButton key={p} value={p}>
                    {p}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Pressure</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={units.pressure}
                onChange={(_, val: PressureUnit | null) => {
                  if (val) onUpdateUnit("pressure", val);
                }}
                sx={segmentedSx}
              >
                {PRESSURE_OPTIONS.map((p) => (
                  <ToggleButton key={p} value={p}>
                    {p}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Distance</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={units.distance}
                onChange={(_, val: DistanceUnit | null) => {
                  if (val) onUpdateUnit("distance", val);
                }}
                sx={segmentedSx}
              >
                {DISTANCE_OPTIONS.map((d) => (
                  <ToggleButton key={d} value={d}>
                    {d}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            <Box>
              <Typography sx={labelSx}>Appearance</Typography>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={theme}
                onChange={(_, val: ThemeMode | null) => {
                  if (val) onThemeChange(val);
                }}
                sx={segmentedSx}
              >
                {(["dynamic", "light", "dark"] as ThemeMode[]).map((m) => (
                  <ToggleButton key={m} value={m} sx={{ textTransform: "capitalize" }}>
                    {m}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>
          </Stack>
        </Popover>
      </Stack>
    </Box>
  );
}
