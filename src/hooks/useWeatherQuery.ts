import { useQuery } from "@tanstack/react-query";
import type { Location, WeatherBundle } from "../types/weather";
import { fetchWeatherBundle } from "../services/weatherProviders";

export function useWeatherQuery(location: Location) {
  return useQuery<WeatherBundle, Error>({
    queryKey: ["weather", location.lat.toFixed(3), location.lon.toFixed(3)],
    queryFn: () => fetchWeatherBundle(location),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchInterval: 10 * 60_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    placeholderData: (previousData) => previousData,
  });
}
