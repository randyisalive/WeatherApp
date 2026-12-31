import { useEffect, useState } from "react";
import { Box, Button, Card, CardContent, Chip, Paper, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AirRoundedIcon from "@mui/icons-material/AirRounded";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import DeviceThermostatRoundedIcon from "@mui/icons-material/DeviceThermostatRounded";
import GrainRoundedIcon from "@mui/icons-material/GrainRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import {
  degreesToCompass,
  formatPrecipitation,
  formatTemperature,
  formatWind,
} from "../lib/units";
import { formatLiveTime } from "../lib/weatherMath";
import { MONO_FONT, resolveWeatherTokens } from "../theme/weatherTheme";
import { WeatherIcon } from "./WeatherIcon";

interface CurrentHeroProps {
  bundle: WeatherBundle;
  units: UnitPreferences;
  isFetching: boolean;
  onRefresh: () => void;
}

export function CurrentHero({ bundle, units, isFetching, onRefresh }: CurrentHeroProps) {
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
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

  const pillSx = {
    backgroundColor: tokens.surfaceStrong,
    border: `1px solid ${tokens.surfaceBorder}`,
    borderRadius: "18px",
    px: 2,
    py: 1.7,
    display: "flex",
    flexDirection: "column",
    gap: 0.35,
    color: tokens.textPrimary,
  };

  const pillLabelSx = {
    fontSize: "0.72rem",
    fontWeight: 600,
    letterSpacing: "0.05em",
    textTransform: "uppercase" as const,
    color: tokens.textMuted,
    display: "inline-flex",
    alignItems: "center",
    gap: 0.5,
  };

  return (
    <Card component="section" aria-label="Current weather conditions">
      <CardContent
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.4fr 1fr" },
          gap: 2.5,
          alignItems: "center",
          p: { xs: 2.5, md: "24px 32px" },
          "&:last-child": { pb: { xs: 2.5, md: 3 } },
        }}
      >
        <Box>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 1.25, flexWrap: "wrap" }}>
            <Typography
              component="h1"
              sx={{
                fontSize: "clamp(1.75rem, 3.6vw, 2.5rem)",
                fontWeight: 700,
                letterSpacing: "-0.03em",
                lineHeight: 1.15,
              }}
            >
              {location.name}
            </Typography>
            {regionLine && (
              <Typography component="span" sx={{ fontSize: "0.95rem", color: tokens.textSecondary }}>
                {regionLine}
              </Typography>
            )}
          </Box>

          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: "center",
              flexWrap: "wrap",
              mt: 0.5,
              fontSize: "0.85rem",
              color: tokens.textMuted,
            }}
          >
            <span>{liveClock}</span>
            <span aria-hidden="true">•</span>
            <Typography
              component="span"
              sx={{ fontFamily: MONO_FONT, fontSize: "0.78rem", color: "inherit" }}
            >
              {location.lat.toFixed(2)}°, {location.lon.toFixed(2)}°
            </Typography>
          </Stack>

          <Stack direction="row" spacing={2} sx={{ alignItems: "center", mt: 1.5 }}>
            <WeatherIcon
              category={current.condition.category}
              isDay={current.condition.isDay}
              size={84}
              label={current.condition.label}
            />
            <Typography
              sx={{
                fontSize: "clamp(3.5rem, 8vw, 5.5rem)",
                fontWeight: 300,
                letterSpacing: "-0.04em",
                lineHeight: 1,
              }}
            >
              {formatTemperature(current.temperatureC, units.temperature)}
            </Typography>
            <Stack spacing={0.3}>
              <Typography sx={{ fontSize: "1.25rem", fontWeight: 600 }}>
                {current.condition.label}
              </Typography>
              {today && (
                <Stack
                  direction="row"
                  spacing={1.25}
                  sx={{ fontSize: "0.9rem", color: tokens.textSecondary }}
                >
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}
                  >
                    <ArrowUpwardRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                    {formatTemperature(today.tempMaxC, units.temperature)}
                  </Box>
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}
                  >
                    <ArrowDownwardRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                    {formatTemperature(today.tempMinC, units.temperature)}
                  </Box>
                </Stack>
              )}
            </Stack>
          </Stack>
        </Box>

        <Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 1.5,
            }}
          >
            <Paper elevation={0} sx={pillSx}>
              <Typography component="span" sx={pillLabelSx}>
                <DeviceThermostatRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                Feels Like
              </Typography>
              <Typography sx={{ fontSize: "1.15rem", fontWeight: 600 }}>
                {formatTemperature(current.feelsLikeC, units.temperature)}
              </Typography>
              <Typography sx={{ fontSize: "0.74rem", color: tokens.textMuted }}>
                {Math.abs(feelsDelta) <= 1
                  ? "Close to actual"
                  : feelsDelta > 0
                    ? "Warmer due to humidity"
                    : "Cooler with wind"}
              </Typography>
            </Paper>

            <Paper elevation={0} sx={pillSx}>
              <Typography component="span" sx={pillLabelSx}>
                <AirRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                Wind
              </Typography>
              <Typography sx={{ fontSize: "1.15rem", fontWeight: 600 }}>
                {formatWind(current.windSpeedKmh, units.wind)}
              </Typography>
              <Typography sx={{ fontSize: "0.74rem", color: tokens.textMuted }}>
                {degreesToCompass(current.windDirectionDeg)} • Gusts{" "}
                {formatWind(current.windGustKmh, units.wind)}
              </Typography>
            </Paper>

            <Paper elevation={0} sx={pillSx}>
              <Typography component="span" sx={pillLabelSx}>
                <WaterDropOutlinedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                Humidity
              </Typography>
              <Typography sx={{ fontSize: "1.15rem", fontWeight: 600 }}>
                {Math.round(current.humidityPct)}%
              </Typography>
              <Typography sx={{ fontSize: "0.74rem", color: tokens.textMuted }}>
                Dew point {formatTemperature(current.dewPointC, units.temperature)}
              </Typography>
            </Paper>

            <Paper elevation={0} sx={pillSx}>
              <Typography component="span" sx={pillLabelSx}>
                <GrainRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                Precipitation
              </Typography>
              <Typography sx={{ fontSize: "1.15rem", fontWeight: 600 }}>
                {formatPrecipitation(current.precipitationMm, units.precipitation)}
              </Typography>
              <Typography sx={{ fontSize: "0.74rem", color: tokens.textMuted }}>
                Cloud cover {Math.round(current.cloudCoverPct)}%
              </Typography>
            </Paper>
          </Box>

          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: "center", justifyContent: "flex-end", mt: 1.5 }}
          >
            <Chip
              label={bundle.provider === "open-meteo" ? "Open-Meteo" : "WeatherAPI Proxy"}
              size="small"
              variant="outlined"
              sx={{
                height: 24,
                fontSize: "0.72rem",
                color: tokens.textMuted,
                borderColor: tokens.surfaceBorder,
                backgroundColor: tokens.surface,
              }}
            />
            <Button
              size="small"
              variant="outlined"
              onClick={onRefresh}
              disabled={isFetching}
              aria-label="Refresh weather data"
              startIcon={
                <RefreshRoundedIcon
                  sx={{
                    fontSize: 15,
                    ...(isFetching ? { animation: "spin 1s linear infinite" } : {}),
                  }}
                  aria-hidden="true"
                />
              }
              sx={{
                height: 28,
                px: 1.3,
                fontSize: "0.72rem",
                color: tokens.textPrimary,
                borderColor: tokens.surfaceBorder,
                backgroundColor: tokens.surface,
                "&:hover": {
                  backgroundColor: tokens.surfaceHover,
                  borderColor: tokens.surfaceBorderStrong,
                },
              }}
            >
              {isFetching ? "Updating" : "Refresh"}
            </Button>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
