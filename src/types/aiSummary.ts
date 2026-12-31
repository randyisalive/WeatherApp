export type ReportStyle = "concise" | "detailed" | "travel";

export type WeatherRiskLevel = "low" | "moderate" | "elevated" | "high";

export interface NineRouterConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  style: ReportStyle;
  autoGenerate: boolean;
  useServerProxy: boolean;
}

export interface NineRouterModel {
  id: string;
  ownedBy?: string;
}

export interface AiSummaryRecommendations {
  clothing: string;
  outdoorWindow: string;
  travel: string;
}

export interface AiSummaryUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface AiSummaryReport {
  headline: string;
  summary: string;
  riskLevel: WeatherRiskLevel;
  highlights: string[];
  recommendations: AiSummaryRecommendations;
  model: string;
  provider: "9router" | "9router-proxy";
  generatedAt: string;
  latencyMs: number;
  usage?: AiSummaryUsage;
  rawFallback?: boolean;
}
