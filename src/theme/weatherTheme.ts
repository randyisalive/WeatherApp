import { createTheme, type Theme } from "@mui/material/styles";
import type { ThemeMode } from "../types/weather";

export type SkyKey =
  | "clear-day"
  | "clear-night"
  | "dawn"
  | "dusk"
  | "cloudy"
  | "rain"
  | "storm"
  | "snow"
  | "fog";

export interface WeatherTokens {
  bgGradient: string;
  orb1: string;
  orb2: string;
  surface: string;
  surfaceStrong: string;
  surfaceHover: string;
  surfaceBorder: string;
  surfaceBorderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentWarm: string;
  accentRain: string;
  accentGood: string;
  accentDanger: string;
  accentElevated: string;
  popoverBg: string;
  popoverBorder: string;
  popoverText: string;
  popoverMuted: string;
  shadowCard: string;
  shadowPopover: string;
  skeletonBase: string;
  skeletonShine: string;
  paletteMode: "light" | "dark";
}

declare module "@mui/material/styles" {
  interface Theme {
    weather: WeatherTokens;
  }
  interface ThemeOptions {
    weather?: WeatherTokens;
  }
}

const DARK_BASE: WeatherTokens = {
  bgGradient: "linear-gradient(155deg, #0369a1 0%, #0284c7 42%, #38bdf8 100%)",
  orb1: "rgba(254, 240, 138, 0.34)",
  orb2: "rgba(186, 230, 253, 0.26)",
  surface: "rgba(15, 23, 42, 0.24)",
  surfaceStrong: "rgba(15, 23, 42, 0.36)",
  surfaceHover: "rgba(255, 255, 255, 0.14)",
  surfaceBorder: "rgba(255, 255, 255, 0.18)",
  surfaceBorderStrong: "rgba(255, 255, 255, 0.3)",
  textPrimary: "#ffffff",
  textSecondary: "rgba(255, 255, 255, 0.8)",
  textMuted: "rgba(255, 255, 255, 0.62)",
  accent: "#7dd3fc",
  accentWarm: "#fbbf24",
  accentRain: "#38bdf8",
  accentGood: "#4ade80",
  accentDanger: "#f87171",
  accentElevated: "#fb923c",
  popoverBg: "rgba(15, 23, 42, 0.94)",
  popoverBorder: "rgba(255, 255, 255, 0.16)",
  popoverText: "#f8fafc",
  popoverMuted: "rgba(248, 250, 252, 0.66)",
  shadowCard: "0 18px 45px rgba(2, 6, 23, 0.18)",
  shadowPopover: "0 24px 60px rgba(2, 6, 23, 0.45)",
  skeletonBase: "rgba(255, 255, 255, 0.12)",
  skeletonShine: "rgba(255, 255, 255, 0.24)",
  paletteMode: "dark",
};

const SKY_GRADIENTS: Record<SkyKey, { bgGradient: string; orb1: string; orb2: string }> = {
  "clear-day": {
    bgGradient: "linear-gradient(155deg, #0369a1 0%, #0284c7 42%, #38bdf8 100%)",
    orb1: "rgba(254, 240, 138, 0.34)",
    orb2: "rgba(186, 230, 253, 0.26)",
  },
  "clear-night": {
    bgGradient: "linear-gradient(160deg, #090d24 0%, #111936 52%, #1e2a54 100%)",
    orb1: "rgba(129, 140, 248, 0.2)",
    orb2: "rgba(56, 189, 248, 0.14)",
  },
  dawn: {
    bgGradient: "linear-gradient(160deg, #312e81 0%, #7c3aed 38%, #fb923c 100%)",
    orb1: "rgba(253, 186, 116, 0.32)",
    orb2: "rgba(196, 181, 253, 0.22)",
  },
  dusk: {
    bgGradient: "linear-gradient(160deg, #1e1b4b 0%, #9d174d 48%, #f97316 100%)",
    orb1: "rgba(251, 146, 60, 0.34)",
    orb2: "rgba(244, 114, 182, 0.22)",
  },
  cloudy: {
    bgGradient: "linear-gradient(160deg, #334155 0%, #475569 52%, #64748b 100%)",
    orb1: "rgba(226, 232, 240, 0.16)",
    orb2: "rgba(148, 163, 184, 0.2)",
  },
  rain: {
    bgGradient: "linear-gradient(160deg, #0f172a 0%, #1e3a5f 55%, #334155 100%)",
    orb1: "rgba(56, 189, 248, 0.2)",
    orb2: "rgba(100, 116, 139, 0.22)",
  },
  storm: {
    bgGradient: "linear-gradient(160deg, #09090b 0%, #1e1b4b 50%, #312e81 100%)",
    orb1: "rgba(168, 85, 247, 0.22)",
    orb2: "rgba(56, 189, 248, 0.16)",
  },
  snow: {
    bgGradient: "linear-gradient(160deg, #475569 0%, #64748b 50%, #94a3b8 100%)",
    orb1: "rgba(241, 245, 249, 0.32)",
    orb2: "rgba(186, 230, 253, 0.24)",
  },
  fog: {
    bgGradient: "linear-gradient(160deg, #3f4b5b 0%, #5b6978 52%, #7c8b99 100%)",
    orb1: "rgba(241, 245, 249, 0.2)",
    orb2: "rgba(203, 213, 225, 0.18)",
  },
};

export const DEFAULT_WEATHER_TOKENS: WeatherTokens = DARK_BASE;

export function getWeatherTokens(theme: ThemeMode, skyKey: SkyKey): WeatherTokens {
  if (theme === "light") {
    return {
      bgGradient: "linear-gradient(160deg, #eff6ff 0%, #e0f2fe 52%, #f8fafc 100%)",
      orb1: "rgba(251, 191, 36, 0.18)",
      orb2: "rgba(56, 189, 248, 0.2)",
      surface: "rgba(255, 255, 255, 0.72)",
      surfaceStrong: "rgba(255, 255, 255, 0.9)",
      surfaceHover: "rgba(15, 23, 42, 0.06)",
      surfaceBorder: "rgba(15, 23, 42, 0.1)",
      surfaceBorderStrong: "rgba(15, 23, 42, 0.2)",
      textPrimary: "#0f172a",
      textSecondary: "rgba(15, 23, 42, 0.78)",
      textMuted: "rgba(15, 23, 42, 0.56)",
      accent: "#0284c7",
      accentWarm: "#d97706",
      accentRain: "#0284c7",
      accentGood: "#16a34a",
      accentDanger: "#dc2626",
      accentElevated: "#c2410c",
      popoverBg: "rgba(255, 255, 255, 0.98)",
      popoverBorder: "rgba(15, 23, 42, 0.12)",
      popoverText: "#0f172a",
      popoverMuted: "rgba(15, 23, 42, 0.6)",
      shadowCard: "0 10px 30px rgba(15, 23, 42, 0.06)",
      shadowPopover: "0 20px 50px rgba(15, 23, 42, 0.16)",
      skeletonBase: "rgba(15, 23, 42, 0.08)",
      skeletonShine: "rgba(15, 23, 42, 0.14)",
      paletteMode: "light",
    };
  }

  if (theme === "dark") {
    return {
      ...DARK_BASE,
      bgGradient: "linear-gradient(155deg, #020617 0%, #0f172a 55%, #1e293b 100%)",
      orb1: "rgba(56, 189, 248, 0.12)",
      orb2: "rgba(99, 102, 241, 0.15)",
      surface: "rgba(30, 41, 59, 0.56)",
      surfaceStrong: "rgba(30, 41, 59, 0.78)",
      surfaceHover: "rgba(148, 163, 184, 0.14)",
      surfaceBorder: "rgba(148, 163, 184, 0.18)",
      surfaceBorderStrong: "rgba(148, 163, 184, 0.34)",
      textPrimary: "#f8fafc",
      textSecondary: "rgba(248, 250, 252, 0.78)",
      textMuted: "rgba(248, 250, 252, 0.55)",
      popoverBg: "rgba(15, 23, 42, 0.96)",
      popoverBorder: "rgba(148, 163, 184, 0.22)",
      popoverText: "#f8fafc",
      popoverMuted: "rgba(248, 250, 252, 0.6)",
    };
  }

  return {
    ...DARK_BASE,
    ...SKY_GRADIENTS[skyKey],
  };
}

export function resolveWeatherTokens(theme: Theme): WeatherTokens {
  return theme.weather ?? DEFAULT_WEATHER_TOKENS;
}

export function createWeatherTheme(themeMode: ThemeMode, skyKey: SkyKey): Theme {
  const tokens = getWeatherTokens(themeMode, skyKey);

  return createTheme({
    weather: tokens,
    palette: {
      mode: tokens.paletteMode,
      primary: {
        main: tokens.accent,
      },
      secondary: {
        main: tokens.accentWarm,
      },
      info: {
        main: tokens.accentRain,
      },
      success: {
        main: tokens.accentGood,
      },
      warning: {
        main: tokens.accentWarm,
      },
      error: {
        main: tokens.accentDanger,
      },
      background: {
        default: tokens.paletteMode === "light" ? "#eff6ff" : "#0f172a",
        paper: tokens.popoverBg,
      },
      text: {
        primary: tokens.textPrimary,
        secondary: tokens.textSecondary,
      },
      divider: tokens.surfaceBorder,
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily:
        '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      h1: {
        fontWeight: 700,
        letterSpacing: "-0.03em",
      },
      h2: {
        fontWeight: 700,
        letterSpacing: "-0.02em",
      },
      h3: {
        fontWeight: 700,
        letterSpacing: "-0.02em",
      },
      button: {
        textTransform: "none",
        fontWeight: 600,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          "html, body, #root": {
            margin: 0,
            padding: 0,
            minHeight: "100%",
          },
          body: {
            color: tokens.textPrimary,
            background: tokens.bgGradient,
            backgroundAttachment: "fixed",
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
            fontVariantNumeric: "tabular-nums",
            lineHeight: 1.45,
          },
          "@keyframes spin": {
            from: { transform: "rotate(0deg)" },
            to: { transform: "rotate(360deg)" },
          },
          "@keyframes floatSlow": {
            "0%, 100%": { transform: "translateY(0px)" },
            "50%": { transform: "translateY(-2.5px)" },
          },
          "@keyframes rainDrop": {
            "0%": { transform: "translateY(-1px)", opacity: 0.35 },
            "50%": { opacity: 1 },
            "100%": { transform: "translateY(3px)", opacity: 0.25 },
          },
          "@keyframes pulseSoft": {
            "0%, 100%": { opacity: 0.88, transform: "scale(1)" },
            "50%": { opacity: 1, transform: "scale(1.04)" },
          },
          ".wi-float": {
            animation: "floatSlow 4.5s ease-in-out infinite",
          },
          ".wi-pulse": {
            transformOrigin: "center",
            animation: "pulseSoft 5s ease-in-out infinite",
          },
          ".wi-rain": {
            animation: "rainDrop 1.4s ease-in-out infinite",
          },
          ".wi-rain--delay": {
            animationDelay: "0.45s",
          },
          "@media (prefers-reduced-motion: reduce)": {
            "*, *::before, *::after": {
              animationDuration: "0.01ms !important",
              animationIterationCount: "1 !important",
              transitionDuration: "0.01ms !important",
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            background: tokens.surface,
            border: `1px solid ${tokens.surfaceBorder}`,
            borderRadius: 24,
            backdropFilter: "blur(18px)",
            WebkitBackdropFilter: "blur(18px)",
            boxShadow: tokens.shadowCard,
            color: tokens.textPrimary,
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 999,
            whiteSpace: "nowrap",
          },
          outlined: {
            borderColor: tokens.surfaceBorder,
            backgroundColor: tokens.surface,
            color: tokens.textPrimary,
            backdropFilter: "blur(14px)",
            WebkitBackdropFilter: "blur(14px)",
            "&:hover": {
              borderColor: tokens.surfaceBorderStrong,
              backgroundColor: tokens.surfaceHover,
            },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            color: tokens.textPrimary,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            fontWeight: 600,
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            background: tokens.popoverBg,
            color: tokens.popoverText,
            border: `1px solid ${tokens.popoverBorder}`,
            borderRadius: 24,
            boxShadow: tokens.shadowPopover,
          },
        },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            background: tokens.popoverBg,
            color: tokens.popoverText,
            border: `1px solid ${tokens.popoverBorder}`,
            borderRadius: 18,
            boxShadow: tokens.shadowPopover,
          },
        },
      },
      MuiSkeleton: {
        styleOverrides: {
          root: {
            backgroundColor: tokens.skeletonBase,
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            alignItems: "center",
          },
        },
      },
      MuiTooltip: {
        defaultProps: {
          arrow: true,
        },
      },
    },
  });
}

export const MONO_FONT = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

export function glassCardSx(theme: Theme) {
  const t = resolveWeatherTokens(theme);
  return {
    background: t.surface,
    border: `1px solid ${t.surfaceBorder}`,
    borderRadius: "24px",
    backdropFilter: "blur(18px)",
    WebkitBackdropFilter: "blur(18px)",
    boxShadow: t.shadowCard,
    color: t.textPrimary,
  };
}

export function glassButtonSx(theme: Theme) {
  const t = resolveWeatherTokens(theme);
  return {
    height: 40,
    px: 1.7,
    borderRadius: 999,
    border: `1px solid ${t.surfaceBorder}`,
    backgroundColor: t.surface,
    backdropFilter: "blur(14px)",
    WebkitBackdropFilter: "blur(14px)",
    color: t.textPrimary,
    fontSize: "0.84rem",
    fontWeight: 600,
    textTransform: "none",
    whiteSpace: "nowrap",
    "&:hover": {
      backgroundColor: t.surfaceHover,
      borderColor: t.surfaceBorderStrong,
    },
    "&:disabled": {
      opacity: 0.6,
      color: t.textPrimary,
    },
  };
}

export function sectionTitleSx(theme: Theme) {
  const t = resolveWeatherTokens(theme);
  return {
    m: 0,
    fontSize: "0.78rem",
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    color: t.textSecondary,
    display: "inline-flex",
    alignItems: "center",
    gap: 0.75,
  };
}
