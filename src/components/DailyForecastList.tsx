import { useState } from "react";
import {
  Box,
  Card,
  CardContent,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  List,
  ListItemButton,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import WaterDropRoundedIcon from "@mui/icons-material/WaterDropRounded";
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
import { resolveWeatherTokens, sectionTitleSx } from "../theme/weatherTheme";
import { WeatherIcon } from "./WeatherIcon";

interface DailyForecastListProps {
  daily: DailyForecast[];
  units: UnitPreferences;
}

export function DailyForecastList({ daily, units }: DailyForecastListProps) {
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
  const [selectedDay, setSelectedDay] = useState<{ day: DailyForecast; index: number } | null>(
    null
  );

  const globalMin = Math.min(...daily.map((d) => d.tempMinC));
  const globalMax = Math.max(...daily.map((d) => d.tempMaxC));
  const span = Math.max(1, globalMax - globalMin);

  const modalStatSx = {
    border: `1px solid ${tokens.popoverBorder}`,
    borderRadius: "12px",
    px: 1.7,
    py: 1.4,
    backgroundColor: "rgba(148, 163, 184, 0.08)",
    color: tokens.popoverText,
  };

  const modalLabelSx = {
    fontSize: "0.7rem",
    textTransform: "uppercase" as const,
    letterSpacing: "0.05em",
    color: tokens.popoverMuted,
  };

  return (
    <>
      <Card component="section" aria-label="14-day extended forecast">
        <CardContent sx={{ p: 2.5 }}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center", mb: 1.5 }}
          >
            <Typography component="h2" sx={sectionTitleSx(theme)}>
              <CalendarMonthRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
              {daily.length}-Day Forecast
            </Typography>
            <Typography sx={{ fontSize: "0.72rem", color: tokens.textMuted }}>
              Tap a day for breakdown
            </Typography>
          </Stack>

          <List disablePadding sx={{ display: "flex", flexDirection: "column" }}>
            {daily.map((day, idx) => {
              const label = formatDayLabel(day.date, idx);
              const leftPct = ((day.tempMinC - globalMin) / span) * 100;
              const widthPct = Math.max(6, ((day.tempMaxC - day.tempMinC) / span) * 100);

              return (
                <Box key={day.date}>
                  {idx > 0 && <Divider sx={{ borderColor: tokens.surfaceBorder }} />}
                  <ListItemButton
                    onClick={() => setSelectedDay({ day, index: idx })}
                    aria-label={`${label.short} ${label.date}: ${day.condition.label}, low ${formatTemperature(day.tempMinC, units.temperature)}, high ${formatTemperature(day.tempMaxC, units.temperature)}`}
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "78px 34px 44px minmax(80px, 1fr)",
                      alignItems: "center",
                      gap: 1.1,
                      px: 1.3,
                      py: 1.15,
                      borderRadius: idx === 0 ? "12px" : 0,
                      color: tokens.textPrimary,
                      "&:hover": {
                        backgroundColor: tokens.surfaceHover,
                      },
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontSize: "0.88rem", fontWeight: 600, lineHeight: 1.25 }}>
                        {label.short}
                      </Typography>
                      <Typography sx={{ fontSize: "0.7rem", color: tokens.textMuted }}>
                        {label.date}
                      </Typography>
                    </Box>

                    <WeatherIcon
                      category={day.condition.category}
                      isDay
                      size={28}
                      label={day.condition.label}
                    />

                    <Typography
                      component="span"
                      sx={{
                        fontSize: "0.74rem",
                        fontWeight: 600,
                        color: tokens.accentRain,
                        textAlign: "right",
                      }}
                    >
                      {day.precipitationProbabilityPct >= 10 ? (
                        <Box
                          component="span"
                          sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}
                        >
                          <WaterDropRoundedIcon sx={{ fontSize: 12 }} aria-hidden="true" />
                          {Math.round(day.precipitationProbabilityPct)}%
                        </Box>
                      ) : (
                        ""
                      )}
                    </Typography>

                    <Stack direction="row" spacing={0.9} sx={{ alignItems: "center" }}>
                      <Typography
                        component="span"
                        sx={{
                          fontSize: "0.82rem",
                          color: tokens.textMuted,
                          width: 34,
                          textAlign: "right",
                        }}
                      >
                        {formatTemperature(day.tempMinC, units.temperature, { includeSymbol: false })}
                        °
                      </Typography>
                      <Box
                        aria-hidden="true"
                        sx={{
                          position: "relative",
                          flex: 1,
                          height: 6,
                          borderRadius: 999,
                          backgroundColor: tokens.surfaceStrong,
                          overflow: "hidden",
                        }}
                      >
                        <Box
                          sx={{
                            position: "absolute",
                            top: 0,
                            bottom: 0,
                            left: `${leftPct.toFixed(1)}%`,
                            width: `${widthPct.toFixed(1)}%`,
                            borderRadius: 999,
                            background: "linear-gradient(90deg, #38bdf8 0%, #fbbf24 65%, #f97316 100%)",
                          }}
                        />
                      </Box>
                      <Typography
                        component="span"
                        sx={{ fontSize: "0.84rem", fontWeight: 700, width: 34 }}
                      >
                        {formatTemperature(day.tempMaxC, units.temperature, { includeSymbol: false })}
                        °
                      </Typography>
                    </Stack>
                  </ListItemButton>
                </Box>
              );
            })}
          </List>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        maxWidth="sm"
        fullWidth
        transitionDuration={0}
        aria-labelledby=""
        slotProps={{
          paper: {
            "aria-label": "Daily forecast breakdown",
            "aria-labelledby": undefined,
            sx: {
              backgroundColor: tokens.popoverBg,
              color: tokens.popoverText,
              border: `1px solid ${tokens.popoverBorder}`,
              borderRadius: "24px",
              boxShadow: tokens.shadowPopover,
              p: 1,
            },
          },
        }}
      >
        {selectedDay && (
          <>
            <DialogTitle
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.5,
                pb: 1.5,
              }}
            >
              <Stack direction="row" spacing={1.7} sx={{ alignItems: "center" }}>
                <WeatherIcon
                  category={selectedDay.day.condition.category}
                  isDay
                  size={48}
                  label={selectedDay.day.condition.label}
                />
                <Box>
                  <Typography component="h3" sx={{ fontSize: "1.25rem", fontWeight: 700 }}>
                    {formatDayLabel(selectedDay.day.date, selectedDay.index).short} —{" "}
                    {formatDayLabel(selectedDay.day.date, selectedDay.index).date}
                  </Typography>
                  <Typography sx={{ fontSize: "0.88rem", color: tokens.popoverMuted }}>
                    {selectedDay.day.condition.label}
                  </Typography>
                </Box>
              </Stack>
              <IconButton
                aria-label="Close breakdown"
                onClick={() => setSelectedDay(null)}
                sx={{
                  width: 38,
                  height: 38,
                  border: `1px solid ${tokens.popoverBorder}`,
                  color: tokens.popoverText,
                }}
              >
                <CloseRoundedIcon fontSize="small" />
              </IconButton>
            </DialogTitle>

            <DialogContent>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 1.5,
                }}
              >
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Day / Night Temp</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatTemperature(selectedDay.day.tempMaxC, units.temperature)} /{" "}
                    {formatTemperature(selectedDay.day.tempMinC, units.temperature)}
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Feels Like Range</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatTemperature(selectedDay.day.feelsLikeMaxC, units.temperature)} /{" "}
                    {formatTemperature(selectedDay.day.feelsLikeMinC, units.temperature)}
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Precipitation</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {Math.round(selectedDay.day.precipitationProbabilityPct)}% •{" "}
                    {formatPrecipitation(selectedDay.day.precipitationMm, units.precipitation)}
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Peak Wind / Gust</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatWind(selectedDay.day.windSpeedMaxKmh, units.wind)} /{" "}
                    {formatWind(selectedDay.day.windGustMaxKmh, units.wind)} (
                    {degreesToCompass(selectedDay.day.windDirectionDominantDeg)})
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>UV Index Peak</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {selectedDay.day.uvIndexMax.toFixed(1)} (
                    {getUvCategory(selectedDay.day.uvIndexMax).label})
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Daylight</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatDuration(selectedDay.day.daylightDurationSec)}
                  </Typography>
                  <Typography sx={{ fontSize: "0.72rem", color: tokens.popoverMuted }}>
                    {formatDaylightDelta(selectedDay.day.daylightDeltaSec)}
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Sunrise</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatClockTime(selectedDay.day.sunrise)}
                  </Typography>
                </Paper>
                <Paper elevation={0} sx={modalStatSx}>
                  <Typography sx={modalLabelSx}>Sunset</Typography>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 700, mt: 0.3 }}>
                    {formatClockTime(selectedDay.day.sunset)}
                  </Typography>
                </Paper>
              </Box>
            </DialogContent>
          </>
        )}
      </Dialog>
    </>
  );
}
