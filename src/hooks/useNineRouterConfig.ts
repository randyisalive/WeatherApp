import { useCallback, useEffect, useState } from "react";
import type { NineRouterConfig, ReportStyle } from "../types/aiSummary";
import {
  AI_SUMMARY_PROXY_URL,
  DEFAULT_NINEROUTER_BASE_URL,
  DEFAULT_NINEROUTER_MODEL,
} from "../services/nineRouter";

const STORAGE_KEY = "weatherapp.ninerouter.v2";
const LEGACY_STORAGE_KEY = "weatherapp.ninerouter.v1";

function isReportStyle(value: unknown): value is ReportStyle {
  return value === "concise" || value === "detailed" || value === "travel";
}

export function getDefaultNineRouterConfig(): NineRouterConfig {
  const envBase = (import.meta.env.VITE_9ROUTER_BASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_9ROUTER_API_KEY as string | undefined)?.trim();
  const envModel = (import.meta.env.VITE_9ROUTER_MODEL as string | undefined)?.trim();
  const envAuto = (import.meta.env.VITE_AI_SUMMARY_AUTO as string | undefined)?.trim();

  return {
    baseUrl: envBase || DEFAULT_NINEROUTER_BASE_URL,
    apiKey: envKey || "",
    model: envModel || DEFAULT_NINEROUTER_MODEL,
    style: "concise",
    autoGenerate: envAuto === "true",
    useServerProxy: Boolean(AI_SUMMARY_PROXY_URL),
  };
}

function readStoredConfig(): NineRouterConfig {
  const defaults = getDefaultNineRouterConfig();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const legacyRaw = !raw ? window.localStorage.getItem(LEGACY_STORAGE_KEY) : null;
    const sourceRaw = raw ?? legacyRaw;
    if (!sourceRaw) return defaults;
    const parsed: unknown = JSON.parse(sourceRaw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return defaults;
    }
    const obj = parsed as Record<string, unknown>;
    return {
      baseUrl:
        typeof obj.baseUrl === "string" && obj.baseUrl.trim()
          ? obj.baseUrl.trim()
          : defaults.baseUrl,
      apiKey: typeof obj.apiKey === "string" ? obj.apiKey : defaults.apiKey,
      model:
        typeof obj.model === "string" && obj.model.trim()
          ? obj.model.trim()
          : defaults.model,
      style: isReportStyle(obj.style) ? obj.style : defaults.style,
      autoGenerate:
        typeof obj.autoGenerate === "boolean" ? obj.autoGenerate : defaults.autoGenerate,
      useServerProxy:
        raw && typeof obj.useServerProxy === "boolean" && AI_SUMMARY_PROXY_URL
          ? obj.useServerProxy
          : defaults.useServerProxy,
    };
  } catch {
    return defaults;
  }
}

export function useNineRouterConfig() {
  const [config, setConfig] = useState<NineRouterConfig>(readStoredConfig);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const updateConfig = useCallback((patch: Partial<NineRouterConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig(getDefaultNineRouterConfig());
  }, []);

  return {
    config,
    updateConfig,
    resetConfig,
    hasServerProxy: Boolean(AI_SUMMARY_PROXY_URL),
  };
}
