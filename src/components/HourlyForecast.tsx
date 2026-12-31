import { useMemo, useState } from "react";
import { Box, ButtonBase, Card, CardContent, Stack, Tab, Tabs, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AccessTimeRoundedIcon from "@mui/icons-material/AccessTimeRounded";
import type { HourlyPoint, UnitPreferences } from "../types/weather";
import {
  convertTemperature,
  convertWind,
  formatPrecipitation,
  formatTemperature,
  formatWind,
} from "../lib/units";
import { formatHourLabel } from "../lib/weatherMath";
import { resolveWeatherTokens, sectionTitleSx } from "../theme/weatherTheme";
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
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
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
    <Card component="section" aria-label="48-hour forecast">
      <CardContent sx={{ p: 2.5 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            mb: 2,
            flexWrap: "wrap",
          }}
        >
          <Typography component="h2" sx={sectionTitleSx(theme)}>
            <AccessTimeRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
            48-Hour Forecast
          </Typography>
          <Tabs
            value={tab}
            onChange={(_, val: MetricTab) => setTab(val)}
            aria-label="Hourly metric"
            sx={{
              minHeight: 32,
              backgroundColor: tokens.surfaceStrong,
              border: `1px solid ${tokens.surfaceBorder}`,
              borderRadius: 999,
              p: "3px",
              "& .MuiTabs-indicator": { display: "none" },
              "& .MuiTab-root": {
                minHeight: 26,
                minWidth: "auto",
                px: 1.5,
                py: 0.35,
                fontSize: "0.76rem",
                fontWeight: 600,
                textTransform: "none",
                borderRadius: 999,
                color: tokens.textSecondary,
                "&.Mui-selected": {
                  backgroundColor: tokens.surfaceHover,
                  color: tokens.textPrimary,
                  boxShadow: `inset 0 0 0 1px ${tokens.surfaceBorderStrong}`,
                },
              },
            }}
          >
            <Tab value="temp" label="Temp" />
            <Tab value="precip" label="Precip" />
            <Tab value="wind" label="Wind" />
            <Tab value="clouds" label="Clouds" />
          </Tabs>
        </Box>

        {activePoint && (
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
              fontSize: "0.82rem",
              color: tokens.textSecondary,
              mb: 1.5,
            }}
          >
            <span>
              <Box component="strong" sx={{ color: tokens.textPrimary }}>
                {formatHourLabel(activePoint.time, safeIdx === 0)}
              </Box>{" "}
              — {activePoint.condition.label}
            </span>
            <Stack direction="row" spacing={1.75} useFlexGap sx={{ flexWrap: "wrap" }}>
              <span>
                Temp:{" "}
                <Box component="strong" sx={{ color: tokens.textPrimary }}>
                  {formatTemperature(activePoint.temperatureC, units.temperature)}
                </Box>
              </span>
              <span>
                Feels:{" "}
                <Box component="strong" sx={{ color: tokens.textPrimary }}>
                  {formatTemperature(activePoint.feelsLikeC, units.temperature)}
                </Box>
              </span>
              <span>
                Rain:{" "}
                <Box component="strong" sx={{ color: tokens.textPrimary }}>
                  {Math.round(activePoint.precipitationProbabilityPct)}%
                </Box>{" "}
                ({formatPrecipitation(activePoint.precipitationMm, units.precipitation)})
              </span>
              <span>
                Wind:{" "}
                <Box component="strong" sx={{ color: tokens.textPrimary }}>
                  {formatWind(activePoint.windSpeedKmh, units.wind)}
                </Box>
              </span>
            </Stack>
          </Stack>
        )}

        <Box sx={{ position: "relative", width: "100%", mb: 1.5 }}>
          <Box
            component="svg"
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`48-hour ${tab} trend chart`}
            onMouseMove={handleSvgPointer}
            onClick={handleSvgPointer}
            sx={{ display: "block", width: "100%", height: 138, overflow: "visible" }}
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
          </Box>
        </Box>

        <Box
          role="list"
          aria-label="Hourly timeline"
          sx={{
            display: "flex",
            gap: 1.1,
            overflowX: "auto",
            pb: 0.9,
            scrollSnapType: "x proximity",
            scrollbarWidth: "thin",
            scrollbarColor: `${tokens.surfaceBorderStrong} transparent`,
          }}
        >
          {hourly.map((point, idx) => {
            const isSelected = idx === safeIdx;
            return (
              <ButtonBase
                key={point.time}
                role="listitem"
                onClick={() => setSelectedIdx(idx)}
                sx={{
                  flex: "0 0 74px",
                  scrollSnapAlign: "start",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 0.7,
                  py: 1.3,
                  px: 0.8,
                  borderRadius: "18px",
                  border: `1px solid ${isSelected ? tokens.surfaceBorderStrong : "transparent"}`,
                  backgroundColor: isSelected ? tokens.surfaceStrong : "transparent",
                  color: tokens.textPrimary,
                  transition: "background-color 150ms ease, border-color 150ms ease",
                  "&:hover": {
                    backgroundColor: tokens.surfaceStrong,
                    borderColor: tokens.surfaceBorderStrong,
                  },
                }}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: "0.76rem", fontWeight: 600, color: tokens.textSecondary }}
                >
                  {formatHourLabel(point.time, idx === 0)}
                </Typography>
                <WeatherIcon
                  category={point.condition.category}
                  isDay={point.condition.isDay}
                  size={28}
                  label={point.condition.label}
                />
                <Typography component="span" sx={{ fontSize: "0.96rem", fontWeight: 700 }}>
                  {tab === "wind"
                    ? formatWind(point.windSpeedKmh, units.wind)
                    : tab === "clouds"
                      ? `${Math.round(point.cloudCoverPct)}%`
                      : formatTemperature(point.temperatureC, units.temperature)}
                </Typography>
                <Typography
                  component="span"
                  sx={{
                    fontSize: "0.7rem",
                    fontWeight: 600,
                    color: tokens.accentRain,
                    minHeight: "1em",
                  }}
                >
                  {point.precipitationProbabilityPct >= 10
                    ? `${Math.round(point.precipitationProbabilityPct)}%`
                    : ""}
                </Typography>
              </ButtonBase>
            );
          })}
        </Box>
      </CardContent>
    </Card>
  );
}
