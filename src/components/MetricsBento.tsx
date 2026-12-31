import { Box, Card, CardContent, Divider, LinearProgress, Paper, Stack, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import EastRoundedIcon from "@mui/icons-material/EastRounded";
import ExploreRoundedIcon from "@mui/icons-material/ExploreRounded";
import NorthEastRoundedIcon from "@mui/icons-material/NorthEastRounded";
import SouthEastRoundedIcon from "@mui/icons-material/SouthEastRounded";
import SpeedRoundedIcon from "@mui/icons-material/SpeedRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import WbTwilightRoundedIcon from "@mui/icons-material/WbTwilightRounded";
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
import { resolveWeatherTokens, sectionTitleSx } from "../theme/weatherTheme";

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
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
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

  const bentoContentSx = {
    p: 2.5,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: 1.5,
    minHeight: 196,
    height: "100%",
    "&:last-child": { pb: 2.5 },
  };

  const statBoxSx = {
    backgroundColor: tokens.surfaceStrong,
    border: `1px solid ${tokens.surfaceBorder}`,
    borderRadius: "12px",
    px: 1.5,
    py: 1.2,
    color: tokens.textPrimary,
  };

  return (
    <Box
      component="section"
      aria-label="Atmospheric metrics"
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "1fr",
          sm: "repeat(2, minmax(0, 1fr))",
          md: "repeat(3, minmax(0, 1fr))",
        },
        gap: 2,
      }}
    >
      {/* UV Index */}
      <Card component="article">
        <CardContent sx={bentoContentSx}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography component="h3" sx={sectionTitleSx(theme)}>
              <WbSunnyRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              UV Index
            </Typography>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700 }}>{uv.label}</Typography>
          </Stack>
          <Box>
            <Typography
              sx={{ fontSize: "1.85rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}
            >
              {current.uvIndex.toFixed(1)}
            </Typography>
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
                stroke={tokens.accentWarm}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Box>
          <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary }}>
            {uv.advice}
          </Typography>
        </CardContent>
      </Card>

      {/* Wind Compass */}
      <Card component="article">
        <CardContent sx={bentoContentSx}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography component="h3" sx={sectionTitleSx(theme)}>
              <ExploreRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              Wind Compass
            </Typography>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700 }}>
              {degreesToCompass(current.windDirectionDeg)} ({Math.round(current.windDirectionDeg)}°)
            </Typography>
          </Stack>
          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: "center", justifyContent: "space-between" }}
          >
            <Box>
              <Typography
                sx={{ fontSize: "1.85rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}
              >
                {formatWind(current.windSpeedKmh, units.wind)}
              </Typography>
              <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary, mt: 0.5 }}>
                Gusts {formatWind(current.windGustKmh, units.wind)}
              </Typography>
            </Box>
            <svg
              width="86"
              height="86"
              viewBox="0 0 90 90"
              role="img"
              aria-label={`Wind from ${degreesToCompass(current.windDirectionDeg)}`}
            >
              <circle
                cx="45"
                cy="45"
                r="38"
                fill="none"
                stroke={tokens.surfaceBorderStrong}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              <text x="45" y="13" textAnchor="middle" fill={tokens.textMuted} fontSize="9" fontWeight="700">
                N
              </text>
              <text x="79" y="48" textAnchor="middle" fill={tokens.textMuted} fontSize="9" fontWeight="700">
                E
              </text>
              <text x="45" y="85" textAnchor="middle" fill={tokens.textMuted} fontSize="9" fontWeight="700">
                S
              </text>
              <text x="11" y="48" textAnchor="middle" fill={tokens.textMuted} fontSize="9" fontWeight="700">
                W
              </text>
              <g transform={`rotate(${current.windDirectionDeg} 45 45)`}>
                <polygon points="45,18 50,45 45,39 40,45" fill={tokens.accent} />
                <line
                  x1="45"
                  y1="45"
                  x2="45"
                  y2="66"
                  stroke={tokens.textMuted}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle cx="45" cy="45" r="4" fill={tokens.textPrimary} />
              </g>
            </svg>
          </Stack>
        </CardContent>
      </Card>

      {/* Barometric Pressure */}
      <Card component="article">
        <CardContent sx={bentoContentSx}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography component="h3" sx={sectionTitleSx(theme)}>
              <SpeedRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              Pressure
            </Typography>
            <Stack
              direction="row"
              spacing={0.4}
              sx={{
                alignItems: "center",
                fontSize: "0.75rem",
                fontWeight: 700,
                textTransform: "capitalize",
              }}
            >
              {current.pressureTrend === "rising" && (
                <NorthEastRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              )}
              {current.pressureTrend === "falling" && (
                <SouthEastRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              )}
              {current.pressureTrend === "steady" && (
                <EastRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              )}
              <span>{current.pressureTrend}</span>
            </Stack>
          </Stack>
          <Stack spacing={0.5} sx={{ alignItems: "center" }}>
            <svg
              width="150"
              height="78"
              viewBox="0 0 150 78"
              role="img"
              aria-label={`Barometric pressure ${formatPressure(current.pressureHpa, units.pressure)}`}
            >
              <path
                d="M 22 68 A 53 53 0 1 1 128 68"
                fill="none"
                stroke={tokens.surfaceBorderStrong}
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M 22 68 A 53 53 0 1 1 128 68"
                fill="none"
                stroke={tokens.accent}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray="215"
                strokeDashoffset={String(215 - pressureRatio * 215)}
              />
              <g transform={`rotate(${pressureAngleDeg} 75 62)`}>
                <line
                  x1="75"
                  y1="62"
                  x2="75"
                  y2="22"
                  stroke={tokens.textPrimary}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>
              <circle cx="75" cy="62" r="4.5" fill={tokens.textPrimary} />
            </svg>
            <Typography sx={{ fontSize: "1.45rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
              {formatPressure(current.pressureHpa, units.pressure)}
            </Typography>
          </Stack>
        </CardContent>
      </Card>

      {/* Humidity & Dew Point */}
      <Card component="article">
        <CardContent sx={bentoContentSx}>
          <Typography component="h3" sx={sectionTitleSx(theme)}>
            <WaterDropOutlinedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
            Humidity &amp; Dew Point
          </Typography>
          <Box>
            <Typography
              sx={{ fontSize: "1.85rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}
            >
              {Math.round(current.humidityPct)}%
            </Typography>
            <LinearProgress
              variant="determinate"
              value={Math.min(100, Math.max(4, current.humidityPct))}
              aria-hidden="true"
              sx={{
                mt: 1.5,
                height: 8,
                borderRadius: 999,
                backgroundColor: tokens.surfaceStrong,
                "& .MuiLinearProgress-bar": {
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #38bdf8, #818cf8)",
                },
              }}
            />
          </Box>
          <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary }}>
            Dew point {formatTemperature(current.dewPointC, units.temperature)} —{" "}
            {getDewPointComfort(current.dewPointC)}.
          </Typography>
        </CardContent>
      </Card>

      {/* Visibility */}
      <Card component="article">
        <CardContent sx={bentoContentSx}>
          <Stack
            direction="row"
            spacing={1}
            sx={{ justifyContent: "space-between", alignItems: "center" }}
          >
            <Typography component="h3" sx={sectionTitleSx(theme)}>
              <VisibilityRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
              Visibility
            </Typography>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700 }}>
              {getVisibilityLabel(current.visibilityKm)}
            </Typography>
          </Stack>
          <Box>
            <Typography
              sx={{ fontSize: "1.85rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.1 }}
            >
              {formatDistance(current.visibilityKm, units.distance)}
            </Typography>
            <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary, mt: 1 }}>
              Cloud cover: {Math.round(current.cloudCoverPct)}%
            </Typography>
          </Box>
          <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary }}>
            {current.visibilityKm >= 10
              ? "Unobstructed horizontal visibility for road and outdoor travel."
              : "Reduced visibility; allow extra margin when driving or cycling."}
          </Typography>
        </CardContent>
      </Card>

      {/* Solar & Lunar Tracker */}
      {today && (
        <Card component="article" sx={{ gridColumn: "1 / -1" }}>
          <CardContent sx={bentoContentSx}>
            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1,
              }}
            >
              <Typography component="h3" sx={sectionTitleSx(theme)}>
                <WbTwilightRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                Solar &amp; Lunar Tracker
              </Typography>
              <Typography sx={{ fontSize: "0.76rem", color: tokens.textSecondary }}>
                {formatDuration(today.daylightDurationSec)} daylight (
                {formatDaylightDelta(today.daylightDeltaSec)})
              </Typography>
            </Stack>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1.3fr 1fr" },
                gap: 2,
                alignItems: "center",
              }}
            >
              <Stack sx={{ alignItems: "center" }}>
                <svg
                  viewBox="0 0 220 112"
                  style={{ width: "100%", maxWidth: 310, height: "auto" }}
                  role="img"
                  aria-label={`Sunrise at ${formatClockTime(today.sunrise)}, sunset at ${formatClockTime(today.sunset)}`}
                >
                  <path
                    d="M 24 92 A 86 72 0 0 1 196 92"
                    fill="none"
                    stroke={tokens.surfaceBorderStrong}
                    strokeWidth="2.5"
                    strokeDasharray="4 4"
                  />
                  <line
                    x1="12"
                    y1="92"
                    x2="208"
                    y2="92"
                    stroke={tokens.surfaceBorder}
                    strokeWidth="1.5"
                  />
                  {isDaylight && (
                    <g>
                      <circle cx={sunX} cy={sunY} r="10" fill="rgba(251, 191, 36, 0.25)" />
                      <circle cx={sunX} cy={sunY} r="5.5" fill="#fbbf24" />
                    </g>
                  )}
                  <text x="24" y="107" textAnchor="middle" fill={tokens.textMuted} fontSize="9.5">
                    {formatClockTime(today.sunrise)}
                  </text>
                  <text x="196" y="107" textAnchor="middle" fill={tokens.textMuted} fontSize="9.5">
                    {formatClockTime(today.sunset)}
                  </text>
                </svg>
              </Stack>

              <Stack spacing={1.5}>
                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                    gap: 1.5,
                  }}
                >
                  <Paper elevation={0} sx={statBoxSx}>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        color: tokens.textMuted,
                      }}
                    >
                      Sunrise
                    </Typography>
                    <Typography sx={{ fontSize: "0.96rem", fontWeight: 600, mt: 0.2 }}>
                      {formatClockTime(today.sunrise)}
                    </Typography>
                  </Paper>
                  <Paper elevation={0} sx={statBoxSx}>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        color: tokens.textMuted,
                      }}
                    >
                      Sunset
                    </Typography>
                    <Typography sx={{ fontSize: "0.96rem", fontWeight: 600, mt: 0.2 }}>
                      {formatClockTime(today.sunset)}
                    </Typography>
                  </Paper>
                  <Paper elevation={0} sx={statBoxSx}>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        color: tokens.textMuted,
                      }}
                    >
                      Golden Hour AM
                    </Typography>
                    <Typography sx={{ fontSize: "0.96rem", fontWeight: 600, mt: 0.2 }}>
                      {formatMinutesAsClock(sunriseMin)} – {formatMinutesAsClock(sunriseMin + 55)}
                    </Typography>
                  </Paper>
                  <Paper elevation={0} sx={statBoxSx}>
                    <Typography
                      sx={{
                        fontSize: "0.7rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.05em",
                        color: tokens.textMuted,
                      }}
                    >
                      Golden Hour PM
                    </Typography>
                    <Typography sx={{ fontSize: "0.96rem", fontWeight: 600, mt: 0.2 }}>
                      {formatMinutesAsClock(sunsetMin - 55)} – {formatMinutesAsClock(sunsetMin)}
                    </Typography>
                  </Paper>
                </Box>

                <Divider sx={{ borderColor: tokens.surfaceBorder }} />

                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                  <svg width="36" height="36" viewBox="0 0 40 40" role="img" aria-label={moon.name}>
                    <circle
                      cx="20"
                      cy="20"
                      r="15"
                      fill="rgba(148,163,184,0.22)"
                      stroke={tokens.surfaceBorderStrong}
                      strokeWidth="1"
                    />
                    <path
                      d={
                        moon.phase < 0.5
                          ? `M 20 5 A 15 15 0 0 1 20 35 A ${Math.max(0.5, Math.abs(Math.cos(moon.phase * Math.PI * 2)) * 15).toFixed(1)} 15 0 0 ${moon.phase < 0.25 ? 0 : 1} 20 5 Z`
                          : `M 20 5 A 15 15 0 0 0 20 35 A ${Math.max(0.5, Math.abs(Math.cos(moon.phase * Math.PI * 2)) * 15).toFixed(1)} 15 0 0 ${moon.phase > 0.75 ? 1 : 0} 20 5 Z`
                      }
                      fill="#e2e8f0"
                    />
                  </svg>
                  <Box>
                    <Typography sx={{ fontSize: "0.9rem", fontWeight: 600 }}>{moon.name}</Typography>
                    <Typography sx={{ fontSize: "0.76rem", color: tokens.textMuted }}>
                      {moon.illuminationPct}% illuminated tonight
                    </Typography>
                  </Box>
                </Stack>
              </Stack>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
