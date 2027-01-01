import type { Location } from "../types/weather";
import { slugifyLocation } from "../lib/weatherMath";

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim().replace(/\/+$/, "") || "";
const USE_DIRECT_FETCH =
  (import.meta.env.VITE_DIRECT_FETCH as string | undefined)?.trim() === "true";
const GEOCODING_BASE =
  (import.meta.env.VITE_OPEN_METEO_GEOCODING_URL as string | undefined) ||
  "https://geocoding-api.open-meteo.com/v1";

export const DEFAULT_LOCATION: Location = {
  id: "jakarta-id",
  name: "Jakarta",
  region: "Special Capital Region",
  country: "Indonesia",
  countryCode: "ID",
  lat: -6.2088,
  lon: 106.8456,
  timezone: "Asia/Jakarta",
  slug: "jakarta-id",
};

export const POPULAR_LOCATIONS: Location[] = [
  DEFAULT_LOCATION,
  {
    id: "tokyo-jp",
    name: "Tokyo",
    region: "Tokyo",
    country: "Japan",
    countryCode: "JP",
    lat: 35.6762,
    lon: 139.6503,
    timezone: "Asia/Tokyo",
    slug: "tokyo-jp",
  },
  {
    id: "london-gb",
    name: "London",
    region: "England",
    country: "United Kingdom",
    countryCode: "GB",
    lat: 51.5074,
    lon: -0.1278,
    timezone: "Europe/London",
    slug: "london-gb",
  },
  {
    id: "new-york-us",
    name: "New York",
    region: "New York",
    country: "United States",
    countryCode: "US",
    lat: 40.7128,
    lon: -74.006,
    timezone: "America/New_York",
    slug: "new-york-us",
  },
  {
    id: "reykjavik-is",
    name: "Reykjavik",
    region: "Capital Region",
    country: "Iceland",
    countryCode: "IS",
    lat: 64.1466,
    lon: -21.9426,
    timezone: "Atlantic/Reykjavik",
    slug: "reykjavik-is",
  },
  {
    id: "sydney-au",
    name: "Sydney",
    region: "New South Wales",
    country: "Australia",
    countryCode: "AU",
    lat: -33.8688,
    lon: 151.2093,
    timezone: "Australia/Sydney",
    slug: "sydney-au",
  },
];

export function parseCoordinatesQuery(query: string): { lat: number; lon: number } | null {
  const match = query.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

interface OpenMeteoGeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  elevation?: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
}

export async function searchLocations(query: string, signal?: AbortSignal): Promise<Location[]> {
  const trimmed = query.trim();
  if (!trimmed) return POPULAR_LOCATIONS;

  const coords = parseCoordinatesQuery(trimmed);
  if (coords) {
    const label = `${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)}`;
    return [
      {
        id: `coord-${coords.lat.toFixed(3)}-${coords.lon.toFixed(3)}`,
        name: label,
        region: "Coordinates",
        country: "Custom Pin",
        lat: coords.lat,
        lon: coords.lon,
        timezone: "auto",
        slug: `coord-${coords.lat.toFixed(2)}-${coords.lon.toFixed(2)}`,
      },
    ];
  }

  if (trimmed.length < 2) {
    return POPULAR_LOCATIONS.filter((l) => l.name.toLowerCase().includes(trimmed.toLowerCase()));
  }

  const url = USE_DIRECT_FETCH
    ? `${GEOCODING_BASE}/search?${new URLSearchParams({
        name: trimmed,
        count: "8",
        language: "en",
        format: "json",
      })}`
    : `${API_BASE}/api/geocode?${new URLSearchParams({
        q: trimmed,
        count: "8",
        language: "en",
      })}`;

  const response = await fetch(url, {
    signal,
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Geocoding failed (${response.status})`);
  }

  const payload = (await response.json()) as { results?: OpenMeteoGeocodingResult[] };
  if (!payload.results?.length) return [];

  return payload.results.map((r) => {
    const slug = slugifyLocation(r.name, r.country_code);
    return {
      id: String(r.id),
      name: r.name,
      region: r.admin1,
      country: r.country ?? r.country_code ?? "Unknown",
      countryCode: r.country_code,
      lat: r.latitude,
      lon: r.longitude,
      elevation: r.elevation,
      timezone: r.timezone ?? "auto",
      slug,
    };
  });
}

export async function lookupLocationBySlug(slug: string): Promise<Location | null> {
  const popularMatch = POPULAR_LOCATIONS.find((l) => l.slug === slug);
  if (popularMatch) return popularMatch;

  const parts = slug.split("-");
  const maybeCountry = parts.length > 1 && parts[parts.length - 1]?.length === 2 ? parts.pop() : undefined;
  const nameQuery = parts.join(" ");
  if (!nameQuery) return null;

  const results = await searchLocations(nameQuery);
  if (maybeCountry) {
    const exact = results.find(
      (r) => r.countryCode?.toLowerCase() === maybeCountry.toLowerCase()
    );
    if (exact) return exact;
  }
  return results[0] ?? null;
}

export function buildWeatherPath(location: Location): string {
  const params = new URLSearchParams({
    lat: location.lat.toFixed(3),
    lon: location.lon.toFixed(3),
    name: location.name,
  });
  if (location.region) params.set("region", location.region);
  if (location.country) params.set("country", location.country);
  if (location.countryCode) params.set("cc", location.countryCode);
  return `/weather/${encodeURIComponent(location.slug)}?${params.toString()}`;
}
