import { useQuery } from "@tanstack/react-query";
import type { AiSummaryReport, NineRouterConfig } from "../types/aiSummary";
import type { UnitPreferences, WeatherBundle } from "../types/weather";
import { generateWeatherSummary } from "../services/nineRouter";

export function useAiSummary(
  bundle: WeatherBundle | undefined,
  units: UnitPreferences,
  config: NineRouterConfig
) {
  const query = useQuery<AiSummaryReport, Error>({
    queryKey: [
      "ai-summary",
      bundle?.location.lat.toFixed(3),
      bundle?.location.lon.toFixed(3),
      bundle?.fetchedAt,
      units.temperature,
      units.wind,
      units.precipitation,
      config.model,
      config.style,
      config.baseUrl,
      config.useServerProxy,
    ],
    queryFn: ({ signal }) => {
      if (!bundle) {
        throw new Error("Weather data is not ready yet.");
      }
      return generateWeatherSummary(bundle, units, config, signal);
    },
    enabled: Boolean(bundle) && config.autoGenerate,
    staleTime: 15 * 60_000,
    gcTime: 30 * 60_000,
    retry: 0,
    refetchOnWindowFocus: false,
  });

  return {
    report: query.data,
    isGenerating: query.isFetching,
    isError: query.isError,
    error: query.error,
    generate: () => query.refetch(),
  };
}
