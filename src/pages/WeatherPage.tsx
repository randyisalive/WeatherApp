import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  CssBaseline,
  IconButton,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import type { Location, WeatherBundle } from "../types/weather";
import {
  DEFAULT_LOCATION,
  buildWeatherPath,
  lookupLocationBySlug,
} from "../services/geocoding";
import { useWeatherQuery } from "../hooks/useWeatherQuery";
import { usePreferences } from "../hooks/usePreferences";
import { useGeolocation } from "../hooks/useGeolocation";
import { getTimeOfDayBand } from "../lib/weatherMath";
import { createWeatherTheme, type SkyKey } from "../theme/weatherTheme";
import { Header } from "../components/Header";
import { CurrentHero } from "../components/CurrentHero";
import { AiSummaryReport } from "../components/AiSummaryReport";
import { HourlyForecast } from "../components/HourlyForecast";
import { DailyForecastList } from "../components/DailyForecastList";
import { MetricsBento } from "../components/MetricsBento";
import { WeatherSkeleton } from "../components/WeatherSkeleton";

function deriveSkyKey(bundle?: WeatherBundle): SkyKey {
  if (!bundle) return "clear-day";
  const { category, isDay } = bundle.current.condition;
  const today = bundle.daily[0];
  const band = getTimeOfDayBand(bundle.current.time, today?.sunrise, today?.sunset);

  if (category === "thunderstorm") return "storm";
  if (category === "rain" || category === "drizzle" || category === "freezing-rain") return "rain";
  if (category === "snow") return "snow";
  if (category === "fog") return "fog";
  if (category === "cloudy") return "cloudy";
  if (band === "dawn") return "dawn";
  if (band === "dusk") return "dusk";
  return isDay ? "clear-day" : "clear-night";
}

function parseLocationFromUrl(
  slug: string | undefined,
  params: URLSearchParams
): Location | null {
  const lat = Number(params.get("lat"));
  const lon = Number(params.get("lon"));
  if (
    params.has("lat") &&
    params.has("lon") &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  ) {
    const name = params.get("name") || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
    return {
      id: `url-${lat.toFixed(3)}-${lon.toFixed(3)}`,
      name,
      region: params.get("region") || undefined,
      country: params.get("country") || "",
      countryCode: params.get("cc") || undefined,
      lat,
      lon,
      timezone: "auto",
      slug: slug || `coord-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    };
  }
  return null;
}

export function WeatherPage() {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const { units, updateUnit, applyPreset, theme, setTheme } = usePreferences();

  const initialFromUrl = useMemo(
    () => parseLocationFromUrl(slug, searchParams),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [location, setLocation] = useState<Location>(initialFromUrl ?? DEFAULT_LOCATION);

  const selectLocation = useCallback(
    (next: Location) => {
      setLocation(next);
      navigate(buildWeatherPath(next), { replace: false });
    },
    [navigate]
  );

  useEffect(() => {
    const fromParams = parseLocationFromUrl(slug, searchParams);
    if (fromParams) {
      if (
        fromParams.lat.toFixed(3) !== location.lat.toFixed(3) ||
        fromParams.lon.toFixed(3) !== location.lon.toFixed(3)
      ) {
        setLocation(fromParams);
      }
      return;
    }

    if (slug && slug !== location.slug) {
      let cancelled = false;
      lookupLocationBySlug(slug)
        .then((found) => {
          if (!cancelled && found) setLocation(found);
        })
        .catch(() => {
          // Retain current location if slug lookup fails offline
        });
      return () => {
        cancelled = true;
      };
    }
  }, [slug, searchParams, location.lat, location.lon, location.slug]);

  const { data: bundle, isLoading, isFetching, isError, error, refetch } = useWeatherQuery(location);
  const geo = useGeolocation(selectLocation);

  const skyKey = deriveSkyKey(bundle);
  const muiTheme = useMemo(() => createWeatherTheme(theme, skyKey), [theme, skyKey]);
  const tokens = muiTheme.weather;

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Box
        data-theme={theme}
        data-sky={skyKey}
        sx={{
          position: "relative",
          minHeight: "100vh",
          background: tokens.bgGradient,
          color: tokens.textPrimary,
          transition: "background 280ms cubic-bezier(0.2, 0, 0, 1), color 150ms ease",
          overflowX: "clip",
        }}
      >
        <Box
          aria-hidden="true"
          sx={{
            position: "fixed",
            borderRadius: "50%",
            filter: "blur(80px)",
            pointerEvents: "none",
            zIndex: 0,
            width: 460,
            height: 460,
            top: -120,
            right: -100,
            background: tokens.orb1,
          }}
        />
        <Box
          aria-hidden="true"
          sx={{
            position: "fixed",
            borderRadius: "50%",
            filter: "blur(80px)",
            pointerEvents: "none",
            zIndex: 0,
            width: 520,
            height: 520,
            bottom: -160,
            left: -140,
            background: tokens.orb2,
          }}
        />

        <Container
          maxWidth={false}
          sx={{
            position: "relative",
            zIndex: 1,
            maxWidth: 1320,
            px: { xs: 2, md: 3 },
            pt: { xs: 2, md: 3 },
            pb: 4,
            display: "flex",
            flexDirection: "column",
            gap: { xs: 2.5, md: 3 },
          }}
        >
          <Header
            units={units}
            theme={theme}
            isLocating={geo.isLocating}
            onSelectLocation={selectLocation}
            onLocateMe={geo.locate}
            onUpdateUnit={updateUnit}
            onApplyPreset={applyPreset}
            onThemeChange={setTheme}
          />

          {geo.error && (
            <Alert
              severity="warning"
              variant="outlined"
              sx={{
                borderColor: "rgba(251, 191, 36, 0.45)",
                backgroundColor: "rgba(251, 191, 36, 0.14)",
                color: tokens.textPrimary,
              }}
              action={
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="Dismiss location notice"
                  onClick={geo.clearError}
                >
                  <CloseRoundedIcon fontSize="small" />
                </IconButton>
              }
            >
              {geo.error}
            </Alert>
          )}

          {isError && !bundle && (
            <Card role="alert">
              <CardContent sx={{ textAlign: "center", p: 5 }}>
                <ErrorOutlinedIcon
                  sx={{ fontSize: 36, color: tokens.accentDanger, mb: 1.5 }}
                />
                <Typography variant="h6" component="h2" sx={{ mb: 0.75, fontWeight: 700 }}>
                  Unable to load forecast
                </Typography>
                <Typography variant="body2" sx={{ color: tokens.textSecondary, mb: 2.5 }}>
                  {error?.message || "Please check your network connection and try again."}
                </Typography>
                <Button
                  variant="outlined"
                  startIcon={<ReplayRoundedIcon />}
                  onClick={() => void refetch()}
                >
                  Retry
                </Button>
              </CardContent>
            </Card>
          )}

          {isError && bundle && (
            <Alert
              severity="error"
              variant="outlined"
              sx={{
                borderColor: "rgba(248, 113, 113, 0.45)",
                backgroundColor: "rgba(248, 113, 113, 0.16)",
                color: tokens.textPrimary,
              }}
              action={
                <Button
                  color="inherit"
                  size="small"
                  variant="outlined"
                  sx={{ height: 30, px: 1.5, fontSize: "0.76rem" }}
                  onClick={() => void refetch()}
                >
                  Retry
                </Button>
              }
            >
              Showing cached forecast — refresh failed ({error?.message}).
            </Alert>
          )}

          {isLoading && !bundle && <WeatherSkeleton />}

          {bundle && (
            <Stack component="main" spacing={2.5}>
              <CurrentHero
                bundle={bundle}
                units={units}
                isFetching={isFetching}
                onRefresh={() => void refetch()}
              />

              <AiSummaryReport bundle={bundle} units={units} />

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "1fr",
                    lg: "minmax(0, 1.85fr) minmax(320px, 1fr)",
                  },
                  gap: 2.5,
                  alignItems: "start",
                }}
              >
                <Stack spacing={2.5} sx={{ minWidth: 0 }}>
                  <HourlyForecast hourly={bundle.hourly} units={units} />
                  <MetricsBento bundle={bundle} units={units} />
                </Stack>

                <DailyForecastList daily={bundle.daily} units={units} />
              </Box>
            </Stack>
          )}

          <Box
            component="footer"
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              flexWrap: "wrap",
              fontSize: "0.78rem",
              color: tokens.textMuted,
              pt: 1,
            }}
          >
            <Typography variant="caption" sx={{ color: "inherit", fontSize: "inherit" }}>
              Weather data by{" "}
              <Link
                href="https://open-meteo.com/"
                target="_blank"
                rel="noreferrer"
                underline="always"
                sx={{ color: tokens.textSecondary, textUnderlineOffset: "2px" }}
              >
                Open-Meteo
              </Link>{" "}
              with optional edge-proxied fallback.
            </Typography>
            <Typography variant="caption" sx={{ color: "inherit", fontSize: "inherit" }}>
              {bundle
                ? `Updated ${new Date(bundle.fetchedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : "Ready"}
            </Typography>
          </Box>
        </Container>
      </Box>
    </ThemeProvider>
  );
}
