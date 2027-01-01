import type {
  AiSummaryRecommendations,
  AiSummaryReport,
  AiSummaryUsage,
  NineRouterConfig,
  NineRouterModel,
  ReportStyle,
  WeatherRiskLevel,
} from "../types/aiSummary";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import {
  degreesToCompass,
  formatDistance,
  formatPrecipitation,
  formatPressure,
  formatTemperature,
  formatWind,
} from "../lib/units";

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "") || "";
const USE_DIRECT_FETCH =
  (import.meta.env.VITE_DIRECT_FETCH as string | undefined)?.trim() === "true";

export const DEFAULT_NINEROUTER_BASE_URL = "http://localhost:20128/v1";
export const DEFAULT_NINEROUTER_MODEL = "default";

const explicitSummaryProxyUrl =
  (import.meta.env.VITE_AI_SUMMARY_PROXY_URL as string | undefined)?.trim() || "";
export const AI_SUMMARY_PROXY_URL =
  explicitSummaryProxyUrl ||
  (import.meta.env.MODE !== "test" && !USE_DIRECT_FETCH ? `${API_BASE}/api/ai-summary` : "");

const explicitModelsProxyUrl =
  (import.meta.env.VITE_AI_MODELS_PROXY_URL as string | undefined)?.trim() || "";
export const AI_MODELS_PROXY_URL =
  explicitModelsProxyUrl ||
  (AI_SUMMARY_PROXY_URL ? AI_SUMMARY_PROXY_URL.replace(/\/ai-summary\/?$/, "/ai-models") : "");

const MODELS_TIMEOUT_MS = 10_000;
const SUMMARY_TIMEOUT_MS = 30_000;

export type NineRouterErrorCode =
  | "network"
  | "timeout"
  | "auth"
  | "http"
  | "parse"
  | "config";

export class NineRouterError extends Error {
  readonly code: NineRouterErrorCode;
  readonly status?: number;

  constructor(message: string, code: NineRouterErrorCode, status?: number) {
    super(message);
    this.name = "NineRouterError";
    this.code = code;
    this.status = status;
  }
}

export function resolveEffectiveBaseUrl(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  if (!normalized) return DEFAULT_NINEROUTER_BASE_URL;

  const isLocalDefault =
    /^http:\/\/(localhost|127\.0\.0\.1):20128\/v1$/i.test(normalized);

  if (import.meta.env.MODE === "development" && isLocalDefault) {
    return "/9router/v1";
  }

  return normalized;
}

function buildAuthHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  const trimmed = apiKey.trim();
  if (trimmed) {
    headers.Authorization = `Bearer ${trimmed}`;
  }
  return headers;
}

function createTimeoutController(
  timeoutMs: number,
  externalSignal?: AbortSignal
): { controller: AbortController; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    controller,
    didTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    },
  };
}

function extractHourLabel(isoTime: string): string {
  const match = isoTime.match(/T(\d{2}:\d{2})/);
  return match?.[1] ?? isoTime;
}

export function buildWeatherContext(
  bundle: WeatherBundle,
  units: UnitPreferences
): string {
  const { location, current, hourly, daily } = bundle;
  const locationParts = [location.name, location.region, location.country].filter(Boolean);
  const lines: string[] = [
    `Location: ${locationParts.join(", ")} (${location.lat.toFixed(2)}, ${location.lon.toFixed(2)}, tz: ${location.timezone})`,
    `Observed: ${current.time}`,
    `Current: ${current.condition.label}, Temp ${formatTemperature(current.temperatureC, units.temperature)}, Feels like ${formatTemperature(current.feelsLikeC, units.temperature)}, Humidity ${Math.round(current.humidityPct)}%, Dew point ${formatTemperature(current.dewPointC, units.temperature)}`,
    `Wind: ${formatWind(current.windSpeedKmh, units.wind)} ${degreesToCompass(current.windDirectionDeg)}, Gusts ${formatWind(current.windGustKmh, units.wind)}`,
    `Atmosphere: Pressure ${formatPressure(current.pressureHpa, units.pressure)} (${current.pressureTrend}), Visibility ${formatDistance(current.visibilityKm, units.distance)}, UV ${current.uvIndex.toFixed(1)}, Cloud cover ${Math.round(current.cloudCoverPct)}%, Precip ${formatPrecipitation(current.precipitationMm, units.precipitation)}`,
  ];

  const next24 = hourly.slice(0, 24);
  if (next24.length > 0) {
    let minTempC = Number.POSITIVE_INFINITY;
    let maxTempC = Number.NEGATIVE_INFINITY;
    let totalPrecipMm = 0;
    let maxGustKmh = 0;
    let maxUv = 0;
    let peakPrecipProb = -1;
    let peakPrecipTime = "";

    for (const pt of next24) {
      if (pt.temperatureC < minTempC) minTempC = pt.temperatureC;
      if (pt.temperatureC > maxTempC) maxTempC = pt.temperatureC;
      totalPrecipMm += pt.precipitationMm;
      if (pt.windGustKmh > maxGustKmh) maxGustKmh = pt.windGustKmh;
      if (pt.uvIndex > maxUv) maxUv = pt.uvIndex;
      if (pt.precipitationProbabilityPct > peakPrecipProb) {
        peakPrecipProb = pt.precipitationProbabilityPct;
        peakPrecipTime = extractHourLabel(pt.time);
      }
    }

    lines.push(
      `Next 24h: Temp ${formatTemperature(minTempC, units.temperature)} to ${formatTemperature(maxTempC, units.temperature)}, Peak rain chance ${Math.round(Math.max(0, peakPrecipProb))}% around ${peakPrecipTime}, Total precip ${formatPrecipitation(totalPrecipMm, units.precipitation)}, Max gusts ${formatWind(maxGustKmh, units.wind)}, Max UV ${maxUv.toFixed(1)}`
    );
  }

  const next5 = daily.slice(0, 5);
  if (next5.length > 0) {
    lines.push("Next 5-day outlook:");
    for (const d of next5) {
      lines.push(
        `- ${d.date}: ${d.condition.label}, ${formatTemperature(d.tempMinC, units.temperature)} / ${formatTemperature(d.tempMaxC, units.temperature)}, Precip ${Math.round(d.precipitationProbabilityPct)}% (${formatPrecipitation(d.precipitationMm, units.precipitation)}), Max UV ${d.uvIndexMax.toFixed(1)}`
      );
    }
  }

  return lines.join("\n");
}

const STYLE_INSTRUCTIONS: Record<ReportStyle, string> = {
  concise:
    "Keep the report crisp and scannable: a punchy 1-sentence headline, 2 concise sentences in summary, and 3 short bullet highlights.",
  detailed:
    "Provide a thorough meteorological briefing: 3 to 4 informative sentences in summary covering atmospheric shifts, timing, and trend, plus 4 to 5 concrete bullet highlights.",
  travel:
    "Focus on transit, commuting, packing, and outdoor planning: emphasize visibility, wind gusts, rain windows, and day-to-day shifts across the outlook in 2 to 3 sentences and 3 to 4 highlights.",
};

export function buildSummaryPrompts(
  weatherContext: string,
  locationName: string,
  style: ReportStyle
): { system: string; user: string } {
  const system = [
    "You are a precise, practical meteorologist writing a grounded weather briefing.",
    "Cite ONLY numbers, units, and times that appear in the provided forecast telemetry. Never invent readings or alerts.",
    STYLE_INSTRUCTIONS[style],
    "Return ONLY valid JSON (no markdown commentary) with this exact shape:",
    '{',
    '  "headline": "Short briefing headline (max 14 words)",',
    '  "summary": "Plain-language weather summary grounded in telemetry",',
    '  "riskLevel": "low | moderate | elevated | high",',
    '  "highlights": ["3 to 5 concise observations with numbers from telemetry"],',
    '  "recommendations": {',
    '    "clothing": "Specific clothing advice",',
    '    "outdoorWindow": "Best outdoor timing or precaution",',
    '    "travel": "Commute, driving, or transit guidance"',
    "  }",
    "}",
  ].join("\n");

  const user = `Generate a ${style} weather summary report for ${locationName} using only the telemetry below:\n\n${weatherContext}`;

  return { system, user };
}

function normalizeRiskLevel(value: unknown): WeatherRiskLevel {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (
    normalized === "low" ||
    normalized === "moderate" ||
    normalized === "elevated" ||
    normalized === "high"
  ) {
    return normalized;
  }
  return "low";
}

function nonEmptyString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

function stripReasoningTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function extractJsonCandidate(text: string): string | null {
  const fencedMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fencedMatch?.[1]) {
    return fencedMatch[1].trim();
  }
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return text.slice(firstBrace, lastBrace + 1);
  }
  return null;
}

export interface ParsedSummaryContent {
  headline: string;
  summary: string;
  riskLevel: WeatherRiskLevel;
  highlights: string[];
  recommendations: AiSummaryRecommendations;
  rawFallback?: boolean;
}

export function parseAiSummaryContent(rawContent: string): ParsedSummaryContent {
  const cleaned = stripReasoningTags(rawContent);
  const candidate = extractJsonCandidate(cleaned);

  if (candidate) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        const recRaw =
          obj.recommendations && typeof obj.recommendations === "object"
            ? (obj.recommendations as Record<string, unknown>)
            : {};

        const highlightsRaw = Array.isArray(obj.highlights) ? obj.highlights : [];
        const highlights = highlightsRaw
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, 5);

        const summary = nonEmptyString(obj.summary, cleaned);
        const headline = nonEmptyString(obj.headline, "Weather Summary Briefing");

        return {
          headline,
          summary,
          riskLevel: normalizeRiskLevel(obj.riskLevel),
          highlights,
          recommendations: {
            clothing: nonEmptyString(
              recRaw.clothing,
              "Dress in adaptable layers for today's temperatures."
            ),
            outdoorWindow: nonEmptyString(
              recRaw.outdoorWindow,
              "Plan outdoor activities around precipitation and peak UV hours."
            ),
            travel: nonEmptyString(
              recRaw.travel,
              "Check local visibility and rain timing before heading out."
            ),
          },
        };
      }
    } catch {
      // Fall through to plain-text fallback
    }
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const bulletLines = lines
    .filter((line) => /^[-*•]\s+/.test(line))
    .map((line) => line.replace(/^[-*•]\s+/, "").trim())
    .slice(0, 5);

  const proseLines = lines.filter((line) => !/^[-*•]\s+/.test(line));
  const firstLine = proseLines[0] ?? "Weather Summary Briefing";
  const headline = firstLine.length > 96 ? `${firstLine.slice(0, 93).trim()}...` : firstLine;
  const remainingProse = proseLines.slice(1).join(" ").trim();
  const summary = remainingProse || cleaned || "No summary text was returned by the model.";

  return {
    headline,
    summary,
    riskLevel: "low",
    highlights: bulletLines,
    recommendations: {
      clothing: "Dress comfortably for current temperature and humidity.",
      outdoorWindow: "Monitor hourly rain and UV shifts before extended outdoor plans.",
      travel: "Allow extra buffer if rain or gusts are expected during transit.",
    },
    rawFallback: true,
  };
}

interface UpstreamErrorBody {
  error?: { message?: string } | string;
  message?: string;
}

async function readUpstreamError(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return `HTTP ${response.status}`;
    const parsed = JSON.parse(text) as UpstreamErrorBody;
    if (typeof parsed.error === "string" && parsed.error.trim()) return parsed.error.trim();
    if (parsed.error && typeof parsed.error === "object" && parsed.error.message) {
      return parsed.error.message;
    }
    if (typeof parsed.message === "string" && parsed.message.trim()) return parsed.message.trim();
    return text.slice(0, 180);
  } catch {
    return `HTTP ${response.status}`;
  }
}

function classifyHttpError(status: number, detail: string): NineRouterError {
  if (status === 401 || status === 403) {
    return new NineRouterError(
      `9Router authentication failed (${status}): ${detail}. Check your API key in 9Router settings.`,
      "auth",
      status
    );
  }
  return new NineRouterError(
    `9Router request failed (${status}): ${detail}`,
    "http",
    status
  );
}

function classifyCatchError(
  err: unknown,
  didTimeout: boolean,
  targetUrl: string
): NineRouterError {
  if (err instanceof NineRouterError) return err;
  if (didTimeout) {
    return new NineRouterError(
      `Request to 9Router timed out (${targetUrl}). Check that your model is responsive.`,
      "timeout"
    );
  }
  if (err instanceof DOMException && err.name === "AbortError") {
    return new NineRouterError("Request cancelled.", "timeout");
  }
  if (err instanceof TypeError) {
    return new NineRouterError(
      `Could not reach 9Router at ${targetUrl}. Make sure 9Router is running and accessible (or configure CORS / proxy).`,
      "network"
    );
  }
  return new NineRouterError(
    err instanceof Error ? err.message : "Unexpected 9Router error.",
    "network"
  );
}

interface OpenAiModelsResponse {
  data?: Array<{ id?: string; owned_by?: string }>;
}

export async function fetchNineRouterModels(
  config: Pick<NineRouterConfig, "baseUrl" | "apiKey"> & { useServerProxy?: boolean },
  signal?: AbortSignal
): Promise<NineRouterModel[]> {
  const useProxy = Boolean(config.useServerProxy && AI_MODELS_PROXY_URL);
  const effectiveBase = useProxy ? AI_MODELS_PROXY_URL : resolveEffectiveBaseUrl(config.baseUrl);
  const url = useProxy ? AI_MODELS_PROXY_URL : `${effectiveBase}/models`;
  const headers: Record<string, string> = useProxy
    ? { Accept: "application/json" }
    : buildAuthHeaders(config.apiKey);
  const { controller, cleanup, didTimeout } = createTimeoutController(MODELS_TIMEOUT_MS, signal);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await readUpstreamError(response);
      throw classifyHttpError(response.status, detail);
    }

    const payload = (await response.json()) as OpenAiModelsResponse;
    const rawList = Array.isArray(payload.data) ? payload.data : [];

    const models: NineRouterModel[] = rawList
      .filter((m): m is { id: string; owned_by?: string } => typeof m?.id === "string" && m.id.trim().length > 0)
      .map((m) => ({
        id: m.id.trim(),
        ownedBy: typeof m.owned_by === "string" ? m.owned_by : undefined,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    return models;
  } catch (err) {
    throw classifyCatchError(err, didTimeout(), effectiveBase);
  } finally {
    cleanup();
  }
}

interface OpenAiChatResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

interface ProxySummaryResponse {
  content?: string;
  model?: string;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
  };
}

function extractMessageContent(
  content: string | Array<{ type?: string; text?: string }> | undefined
): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
  }
  return "";
}

function normalizeUsage(
  usage:
    | {
        prompt_tokens?: number;
        completion_tokens?: number;
        total_tokens?: number;
        promptTokens?: number;
        completionTokens?: number;
        totalTokens?: number;
      }
    | undefined
): AiSummaryUsage | undefined {
  if (!usage) return undefined;
  const promptTokens = usage.prompt_tokens ?? usage.promptTokens;
  const completionTokens = usage.completion_tokens ?? usage.completionTokens;
  const totalTokens = usage.total_tokens ?? usage.totalTokens;
  if (promptTokens === undefined && completionTokens === undefined && totalTokens === undefined) {
    return undefined;
  }
  return { promptTokens, completionTokens, totalTokens };
}

export async function generateWeatherSummary(
  bundle: WeatherBundle,
  units: UnitPreferences,
  config: NineRouterConfig,
  signal?: AbortSignal
): Promise<AiSummaryReport> {
  const weatherContext = buildWeatherContext(bundle, units);
  const locationName = [bundle.location.name, bundle.location.country]
    .filter(Boolean)
    .join(", ");
  const requestedModel = config.model.trim() || DEFAULT_NINEROUTER_MODEL;
  const startedAt = performance.now();

  if (config.useServerProxy && AI_SUMMARY_PROXY_URL) {
    const { controller, cleanup, didTimeout } = createTimeoutController(
      SUMMARY_TIMEOUT_MS,
      signal
    );
    try {
      const response = await fetch(AI_SUMMARY_PROXY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          weatherContext,
          locationName,
          style: config.style,
          model: requestedModel,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const detail = await readUpstreamError(response);
        throw classifyHttpError(response.status, detail);
      }

      const payload = (await response.json()) as ProxySummaryResponse;
      const content = typeof payload.content === "string" ? payload.content.trim() : "";
      if (!content) {
        throw new NineRouterError("AI proxy returned an empty response.", "parse");
      }

      const parsed = parseAiSummaryContent(content);
      return {
        ...parsed,
        model: payload.model || requestedModel,
        provider: "9router-proxy",
        generatedAt: new Date().toISOString(),
        latencyMs: Math.round(performance.now() - startedAt),
        usage: normalizeUsage(payload.usage),
      };
    } catch (err) {
      throw classifyCatchError(err, didTimeout(), AI_SUMMARY_PROXY_URL);
    } finally {
      cleanup();
    }
  }

  const effectiveBase = resolveEffectiveBaseUrl(config.baseUrl);
  const url = `${effectiveBase}/chat/completions`;
  const { system, user } = buildSummaryPrompts(weatherContext, locationName, config.style);
  const { controller, cleanup, didTimeout } = createTimeoutController(
    SUMMARY_TIMEOUT_MS,
    signal
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...buildAuthHeaders(config.apiKey),
      },
      body: JSON.stringify({
        model: requestedModel,
        temperature: 0.3,
        max_tokens: 650,
        stream: false,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await readUpstreamError(response);
      throw classifyHttpError(response.status, detail);
    }

    const payload = (await response.json()) as OpenAiChatResponse;
    const firstChoice = payload.choices?.[0];
    const content = extractMessageContent(firstChoice?.message?.content).trim();
    if (!content) {
      throw new NineRouterError("9Router returned an empty completion.", "parse");
    }

    const parsed = parseAiSummaryContent(content);
    return {
      ...parsed,
      model: payload.model || requestedModel,
      provider: "9router",
      generatedAt: new Date().toISOString(),
      latencyMs: Math.round(performance.now() - startedAt),
      usage: normalizeUsage(payload.usage),
    };
  } catch (err) {
    throw classifyCatchError(err, didTimeout(), effectiveBase);
  } finally {
    cleanup();
  }
}

export function formatReportAsMarkdown(
  report: AiSummaryReport,
  bundle: WeatherBundle
): string {
  const place = [bundle.location.name, bundle.location.region, bundle.location.country]
    .filter(Boolean)
    .join(", ");

  const lines: string[] = [
    `## AI Weather Summary — ${place}`,
    `**${report.headline}**`,
    `Risk level: **${report.riskLevel.toUpperCase()}**`,
    "",
    report.summary,
  ];

  if (report.highlights.length > 0) {
    lines.push("", "### Key Highlights");
    for (const item of report.highlights) {
      lines.push(`- ${item}`);
    }
  }

  lines.push(
    "",
    "### Recommendations",
    `- **What to wear:** ${report.recommendations.clothing}`,
    `- **Best outdoor window:** ${report.recommendations.outdoorWindow}`,
    `- **Travel & commute:** ${report.recommendations.travel}`,
    "",
    `_Generated via 9Router (${report.model}) at ${new Date(report.generatedAt).toLocaleString()}_`
  );

  return lines.join("\n");
}
