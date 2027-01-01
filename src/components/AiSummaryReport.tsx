import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Collapse,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CheckroomRoundedIcon from "@mui/icons-material/CheckroomRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import ErrorOutlinedIcon from "@mui/icons-material/ErrorOutlined";
import ExploreRoundedIcon from "@mui/icons-material/ExploreRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ReplayRoundedIcon from "@mui/icons-material/ReplayRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import WbSunnyRoundedIcon from "@mui/icons-material/WbSunnyRounded";
import type { NineRouterModel, ReportStyle, WeatherRiskLevel } from "../types/aiSummary";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import { useNineRouterConfig } from "../hooks/useNineRouterConfig";
import { useAiSummary } from "../hooks/useAiSummary";
import { fetchNineRouterModels, formatReportAsMarkdown } from "../services/nineRouter";
import { MONO_FONT, resolveWeatherTokens, sectionTitleSx } from "../theme/weatherTheme";

interface AiSummaryReportProps {
  bundle: WeatherBundle;
  units: UnitPreferences;
}

const STYLE_OPTIONS: Array<{ value: ReportStyle; label: string }> = [
  { value: "concise", label: "Concise" },
  { value: "detailed", label: "Detailed" },
  { value: "travel", label: "Travel" },
];

const RISK_LABELS: Record<WeatherRiskLevel, string> = {
  low: "Low risk",
  moderate: "Moderate risk",
  elevated: "Elevated risk",
  high: "High risk",
};

export function AiSummaryReport({ bundle, units }: AiSummaryReportProps) {
  const theme = useTheme();
  const tokens = resolveWeatherTokens(theme);
  const { config, updateConfig, resetConfig, hasServerProxy } = useNineRouterConfig();
  const { report, isGenerating, isError, error, generate } = useAiSummary(
    bundle,
    units,
    config
  );

  const [configOpen, setConfigOpen] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [models, setModels] = useState<NineRouterModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsFeedback, setModelsFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    if (!report) return;
    const markdown = formatReportAsMarkdown(report, bundle);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleFetchModels = async () => {
    setModelsLoading(true);
    setModelsFeedback(null);
    try {
      const list = await fetchNineRouterModels({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        useServerProxy: config.useServerProxy,
      });
      setModels(list);
      if (list.length > 0) {
        setModelsFeedback({
          kind: "ok",
          text: `Connected — found ${list.length} model${list.length === 1 ? "" : "s"}.`,
        });
      } else {
        setModelsFeedback({
          kind: "ok",
          text: "Connected, but 9Router returned no models.",
        });
      }
    } catch (err) {
      setModels([]);
      setModelsFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to fetch models from 9Router.",
      });
    } finally {
      setModelsLoading(false);
    }
  };

  const handleReset = () => {
    resetConfig();
    setModels([]);
    setModelsFeedback(null);
  };

  const riskStyles: Record<WeatherRiskLevel, { color: string; bg: string; border: string }> = {
    low: {
      color: tokens.accentGood,
      bg: "rgba(74, 222, 128, 0.12)",
      border: "rgba(74, 222, 128, 0.35)",
    },
    moderate: {
      color: tokens.accentWarm,
      bg: "rgba(251, 191, 36, 0.14)",
      border: "rgba(251, 191, 36, 0.4)",
    },
    elevated: {
      color: tokens.accentElevated,
      bg: "rgba(251, 146, 60, 0.16)",
      border: "rgba(251, 146, 60, 0.45)",
    },
    high: {
      color: tokens.accentDanger,
      bg: "rgba(248, 113, 113, 0.16)",
      border: "rgba(248, 113, 113, 0.45)",
    },
  };

  const smallBtnSx = {
    height: 32,
    px: 1.5,
    fontSize: "0.78rem",
    color: tokens.textPrimary,
    borderColor: tokens.surfaceBorder,
    backgroundColor: tokens.surface,
    "&:hover": {
      backgroundColor: tokens.surfaceHover,
      borderColor: tokens.surfaceBorderStrong,
    },
    "&:disabled": {
      opacity: 0.6,
      color: tokens.textPrimary,
    },
  };

  const inputSx = {
    "& .MuiOutlinedInput-root": {
      height: 38,
      fontSize: "0.85rem",
      borderRadius: "8px",
      backgroundColor: tokens.surface,
      color: tokens.textPrimary,
      "& fieldset": { borderColor: tokens.surfaceBorder },
      "&:hover fieldset": { borderColor: tokens.surfaceBorderStrong },
      "&.Mui-focused fieldset": { borderColor: tokens.accent },
    },
    "& input::placeholder": { color: tokens.textMuted, opacity: 1 },
  };

  return (
    <Card component="section" aria-label="AI 9Router weather summary report">
      <CardContent sx={{ p: 2.5, display: "flex", flexDirection: "column", gap: 2 }}>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1.5,
            flexWrap: "wrap",
          }}
        >
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ alignItems: "center", flexWrap: "wrap" }}
          >
            <Typography component="h2" sx={sectionTitleSx(theme)}>
              <AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
              AI Summary Report
            </Typography>
            <Chip
              label="9Router"
              size="small"
              variant="outlined"
              sx={{
                height: 22,
                fontSize: "0.68rem",
                color: tokens.accent,
                borderColor: tokens.surfaceBorder,
                backgroundColor: tokens.surface,
              }}
            />
            {report && (
              <Chip
                label={RISK_LABELS[report.riskLevel]}
                size="small"
                sx={{
                  height: 22,
                  fontSize: "0.7rem",
                  fontWeight: 700,
                  letterSpacing: "0.03em",
                  color: riskStyles[report.riskLevel].color,
                  backgroundColor: riskStyles[report.riskLevel].bg,
                  border: `1px solid ${riskStyles[report.riskLevel].border}`,
                }}
              />
            )}
          </Stack>

          <Stack
            direction="row"
            spacing={0.85}
            useFlexGap
            sx={{ alignItems: "center", flexWrap: "wrap" }}
          >
            <Tabs
              value={config.style}
              onChange={(_, val: ReportStyle) => updateConfig({ style: val })}
              aria-label="Report style"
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
              {STYLE_OPTIONS.map((opt) => (
                <Tab key={opt.value} value={opt.value} label={opt.label} />
              ))}
            </Tabs>

            {report && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => void handleCopy()}
                aria-label={copied ? "Report copied" : "Copy report"}
                startIcon={
                  copied ? (
                    <CheckRoundedIcon sx={{ fontSize: 15 }} aria-hidden="true" />
                  ) : (
                    <ContentCopyRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                  )
                }
                sx={smallBtnSx}
              >
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                  {copied ? "Copied" : "Copy"}
                </Box>
              </Button>
            )}

            <Button
              size="small"
              variant="outlined"
              onClick={() => void generate()}
              disabled={isGenerating}
              aria-label={report ? "Regenerate AI summary report" : "Generate AI summary report"}
              startIcon={
                <RefreshRoundedIcon
                  sx={{
                    fontSize: 15,
                    ...(isGenerating ? { animation: "spin 1s linear infinite" } : {}),
                  }}
                  aria-hidden="true"
                />
              }
              sx={smallBtnSx}
            >
              {isGenerating ? "Generating..." : report ? "Regenerate" : "Generate"}
            </Button>

            <IconButton
              size="small"
              onClick={() => setConfigOpen((prev) => !prev)}
              aria-expanded={configOpen}
              aria-label="Configure 9Router settings"
              title="Configure 9Router"
              sx={{
                width: 32,
                height: 32,
                border: `1px solid ${configOpen ? tokens.surfaceBorderStrong : tokens.surfaceBorder}`,
                backgroundColor: configOpen ? tokens.surfaceStrong : tokens.surface,
                color: tokens.textPrimary,
                "&:hover": {
                  backgroundColor: tokens.surfaceHover,
                  borderColor: tokens.surfaceBorderStrong,
                },
              }}
            >
              <TuneRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
            </IconButton>
          </Stack>
        </Box>

        <Collapse in={configOpen} unmountOnExit>
          <Paper
            elevation={0}
            role="region"
            aria-label="9Router configuration"
            sx={{
              p: 2,
              borderRadius: "18px",
              backgroundColor: tokens.surfaceStrong,
              border: `1px solid ${tokens.surfaceBorder}`,
              color: tokens.textPrimary,
              display: "flex",
              flexDirection: "column",
              gap: 1.5,
            }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "1.2fr 1fr 1.2fr" },
                gap: 1.5,
              }}
            >
              <Box>
                <Typography
                  component="label"
                  htmlFor="ninerouter-base-url"
                  sx={{
                    display: "block",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: tokens.textMuted,
                    mb: 0.6,
                  }}
                >
                  9Router Endpoint URL
                </Typography>
                <TextField
                  id="ninerouter-base-url"
                  type="url"
                  fullWidth
                  size="small"
                  disabled={hasServerProxy && config.useServerProxy}
                  value={config.baseUrl}
                  placeholder={
                    hasServerProxy && config.useServerProxy
                      ? "Managed by server (NINEROUTER_BASE_URL)"
                      : "http://localhost:20128/v1"
                  }
                  onChange={(e) => updateConfig({ baseUrl: e.target.value })}
                  sx={inputSx}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="ninerouter-api-key"
                  sx={{
                    display: "block",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: tokens.textMuted,
                    mb: 0.6,
                  }}
                >
                  API Key (optional)
                </Typography>
                <TextField
                  id="ninerouter-api-key"
                  type={showApiKey ? "text" : "password"}
                  fullWidth
                  size="small"
                  disabled={hasServerProxy && config.useServerProxy}
                  value={config.apiKey}
                  placeholder={
                    hasServerProxy && config.useServerProxy
                      ? "Managed by server (NINEROUTER_API_KEY)"
                      : "sk-..."
                  }
                  onChange={(e) => updateConfig({ apiKey: e.target.value })}
                  slotProps={{
                    htmlInput: { autoComplete: "off" },
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">
                          <IconButton
                            size="small"
                            disabled={hasServerProxy && config.useServerProxy}
                            onClick={() => setShowApiKey((prev) => !prev)}
                            aria-label={showApiKey ? "Hide API key" : "Show API key"}
                            sx={{ color: tokens.textMuted, "&:hover": { color: tokens.textPrimary } }}
                          >
                            {showApiKey ? (
                              <VisibilityOffOutlinedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
                            ) : (
                              <VisibilityOutlinedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
                            )}
                          </IconButton>
                        </InputAdornment>
                      ),
                    },
                  }}
                  sx={inputSx}
                />
              </Box>

              <Box>
                <Typography
                  component="label"
                  htmlFor="ninerouter-model"
                  sx={{
                    display: "block",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: tokens.textMuted,
                    mb: 0.6,
                  }}
                >
                  Model / Combo Alias
                </Typography>
                <Stack direction="row" spacing={0.85} sx={{ alignItems: "center" }}>
                  <TextField
                    id="ninerouter-model"
                    type="text"
                    fullWidth
                    size="small"
                    value={config.model}
                    placeholder="default"
                    onChange={(e) => updateConfig({ model: e.target.value })}
                    sx={inputSx}
                  />
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => void handleFetchModels()}
                    disabled={modelsLoading}
                    startIcon={
                      modelsLoading ? <CircularProgress size={13} color="inherit" /> : undefined
                    }
                    sx={{ ...smallBtnSx, height: 38, flexShrink: 0 }}
                  >
                    Fetch Models
                  </Button>
                </Stack>
              </Box>
            </Box>

            {hasServerProxy && config.useServerProxy && (
              <Typography sx={{ fontSize: "0.78rem", color: tokens.textMuted }}>
                Endpoint URL and API key are configured server-side via{" "}
                <Box component="span" sx={{ fontFamily: MONO_FONT }}>
                  NINEROUTER_BASE_URL
                </Box>{" "}
                and{" "}
                <Box component="span" sx={{ fontFamily: MONO_FONT }}>
                  NINEROUTER_API_KEY
                </Box>
                .
              </Typography>
            )}

            {modelsFeedback && (
              <Typography
                role="status"
                sx={{
                  fontSize: "0.8rem",
                  color: modelsFeedback.kind === "error" ? tokens.accentDanger : tokens.accentGood,
                }}
              >
                {modelsFeedback.text}
              </Typography>
            )}

            {models.length > 0 && (
              <Stack
                direction="row"
                spacing={0.75}
                useFlexGap
                aria-label="Available 9Router models"
                sx={{ flexWrap: "wrap" }}
              >
                {models.map((m) => (
                  <Chip
                    key={m.id}
                    label={m.id}
                    size="small"
                    clickable
                    onClick={() => updateConfig({ model: m.id })}
                    sx={{
                      fontFamily: MONO_FONT,
                      fontSize: "0.75rem",
                      color: config.model === m.id ? tokens.textPrimary : tokens.textSecondary,
                      backgroundColor:
                        config.model === m.id ? tokens.surfaceHover : tokens.surface,
                      border: `1px solid ${config.model === m.id ? tokens.accent : tokens.surfaceBorder}`,
                      "&:hover": {
                        backgroundColor: tokens.surfaceHover,
                        color: tokens.textPrimary,
                      },
                    }}
                  />
                ))}
              </Stack>
            )}

            <Divider sx={{ borderColor: tokens.surfaceBorder }} />

            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1.5,
              }}
            >
              <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: "wrap" }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={config.autoGenerate}
                      onChange={(e) => updateConfig({ autoGenerate: e.target.checked })}
                      sx={{ color: tokens.textSecondary, "&.Mui-checked": { color: tokens.accent } }}
                    />
                  }
                  label={
                    <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary }}>
                      Auto-generate when forecast updates
                    </Typography>
                  }
                />

                {hasServerProxy && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        size="small"
                        checked={config.useServerProxy}
                        onChange={(e) => updateConfig({ useServerProxy: e.target.checked })}
                        sx={{
                          color: tokens.textSecondary,
                          "&.Mui-checked": { color: tokens.accent },
                        }}
                      />
                    }
                    label={
                      <Typography sx={{ fontSize: "0.82rem", color: tokens.textSecondary }}>
                        Use server proxy
                      </Typography>
                    }
                  />
                )}
              </Stack>

              <Button
                size="small"
                variant="outlined"
                onClick={handleReset}
                startIcon={<ReplayRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />}
                sx={smallBtnSx}
              >
                Reset Defaults
              </Button>
            </Stack>
          </Paper>
        </Collapse>

        {isGenerating && !report && (
          <Stack spacing={1.1} aria-busy="true" aria-live="polite" sx={{ py: 0.5 }}>
            <Skeleton variant="rounded" height={22} width="62%" />
            <Skeleton variant="rounded" height={14} width="100%" />
            <Skeleton variant="rounded" height={14} width="88%" />
            <Typography sx={{ fontSize: "0.8rem", color: tokens.textMuted, pt: 0.5 }}>
              Generating weather briefing via 9Router...
            </Typography>
          </Stack>
        )}

        {isError && !isGenerating && (
          <Alert
            severity="error"
            variant="outlined"
            icon={<ErrorOutlinedIcon fontSize="small" />}
            sx={{
              borderColor: "rgba(248, 113, 113, 0.45)",
              backgroundColor: "rgba(248, 113, 113, 0.16)",
              color: tokens.textPrimary,
              flexWrap: "wrap",
              gap: 1,
            }}
            action={
              <Stack direction="row" spacing={0.75}>
                <Button size="small" variant="outlined" onClick={() => void generate()} sx={smallBtnSx}>
                  Retry
                </Button>
                <Button size="small" variant="outlined" onClick={() => setConfigOpen(true)} sx={smallBtnSx}>
                  Configure 9Router
                </Button>
              </Stack>
            }
          >
            {error?.message || "Failed to generate AI summary report."}
          </Alert>
        )}

        {!report && !isGenerating && !isError && (
          <Stack
            direction="row"
            sx={{
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 1.5,
              py: 0.5,
            }}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
              <Typography sx={{ fontSize: "0.9rem", fontWeight: 700 }}>
                Ready to summarize {bundle.location.name}&apos;s forecast
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: tokens.textMuted }}>
                9Router &bull;{" "}
                <Box component="span" sx={{ fontFamily: MONO_FONT }}>
                  {config.model || "default"}
                </Box>
              </Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={() => void generate()}
              startIcon={<AutoAwesomeRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />}
              sx={{
                height: 38,
                px: 2,
                color: tokens.textPrimary,
                backgroundColor: tokens.surfaceStrong,
                borderColor: tokens.surfaceBorderStrong,
                "&:hover": {
                  backgroundColor: tokens.surfaceHover,
                  borderColor: tokens.surfaceBorderStrong,
                },
              }}
            >
              Generate Report
            </Button>
          </Stack>
        )}

        {report && (
          <Stack spacing={2}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1.35fr) minmax(0, 1fr)" },
                gap: 2,
                alignItems: "start",
              }}
            >
              <Stack spacing={1.25}>
                <Typography
                  component="h3"
                  sx={{ fontSize: "1.2rem", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.3 }}
                >
                  {report.headline}
                </Typography>
                <Typography sx={{ fontSize: "0.94rem", lineHeight: 1.55, color: tokens.textSecondary }}>
                  {report.summary}
                </Typography>

                {report.highlights.length > 0 && (
                  <Box
                    component="ul"
                    sx={{
                      m: 0,
                      mt: 0.5,
                      pl: 2.3,
                      display: "flex",
                      flexDirection: "column",
                      gap: 0.6,
                      fontSize: "0.86rem",
                      color: tokens.textSecondary,
                      "& li::marker": { color: tokens.accent },
                    }}
                  >
                    {report.highlights.map((item, idx) => (
                      <li key={`${idx}-${item.slice(0, 24)}`}>{item}</li>
                    ))}
                  </Box>
                )}
              </Stack>

              <Stack spacing={1.25}>
                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: tokens.surfaceStrong,
                    border: `1px solid ${tokens.surfaceBorder}`,
                    borderRadius: "18px",
                    px: 1.9,
                    py: 1.5,
                    color: tokens.textPrimary,
                  }}
                >
                  <Typography
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.6,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: tokens.textMuted,
                      mb: 0.5,
                    }}
                  >
                    <CheckroomRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                    What to Wear
                  </Typography>
                  <Typography sx={{ fontSize: "0.86rem", lineHeight: 1.45 }}>
                    {report.recommendations.clothing}
                  </Typography>
                </Paper>

                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: tokens.surfaceStrong,
                    border: `1px solid ${tokens.surfaceBorder}`,
                    borderRadius: "18px",
                    px: 1.9,
                    py: 1.5,
                    color: tokens.textPrimary,
                  }}
                >
                  <Typography
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.6,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: tokens.textMuted,
                      mb: 0.5,
                    }}
                  >
                    <WbSunnyRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                    Best Outdoor Window
                  </Typography>
                  <Typography sx={{ fontSize: "0.86rem", lineHeight: 1.45 }}>
                    {report.recommendations.outdoorWindow}
                  </Typography>
                </Paper>

                <Paper
                  elevation={0}
                  sx={{
                    backgroundColor: tokens.surfaceStrong,
                    border: `1px solid ${tokens.surfaceBorder}`,
                    borderRadius: "18px",
                    px: 1.9,
                    py: 1.5,
                    color: tokens.textPrimary,
                  }}
                >
                  <Typography
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.6,
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      color: tokens.textMuted,
                      mb: 0.5,
                    }}
                  >
                    <ExploreRoundedIcon sx={{ fontSize: 14 }} aria-hidden="true" />
                    Travel &amp; Commute
                  </Typography>
                  <Typography sx={{ fontSize: "0.86rem", lineHeight: 1.45 }}>
                    {report.recommendations.travel}
                  </Typography>
                </Paper>
              </Stack>
            </Box>

            <Divider sx={{ borderColor: tokens.surfaceBorder }} />

            <Stack
              direction="row"
              sx={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 1,
                fontSize: "0.76rem",
                color: tokens.textMuted,
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: "center", flexWrap: "wrap" }}
              >
                <Chip
                  label={report.model}
                  size="small"
                  variant="outlined"
                  sx={{
                    height: 22,
                    fontSize: "0.72rem",
                    color: tokens.textMuted,
                    borderColor: tokens.surfaceBorder,
                    backgroundColor: tokens.surface,
                  }}
                />
                <span>{(report.latencyMs / 1000).toFixed(1)}s</span>
                {typeof report.usage?.totalTokens === "number" && (
                  <span>{report.usage.totalTokens} tokens</span>
                )}
                <span>
                  Generated{" "}
                  {new Date(report.generatedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </Stack>
              <span>Grounded in live forecast</span>
            </Stack>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
