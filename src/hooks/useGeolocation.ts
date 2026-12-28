import { useCallback, useState } from "react";
import type { Location } from "../types/weather";

interface GeolocationState {
  isLocating: boolean;
  error: string | null;
}

export function useGeolocation(onLocated: (location: Location) => void) {
  const [state, setState] = useState<GeolocationState>({ isLocating: false, error: null });

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setState({ isLocating: false, error: "Geolocation is not supported by your browser." });
      return;
    }

    setState({ isLocating: true, error: null });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = Number(position.coords.latitude.toFixed(3));
        const lon = Number(position.coords.longitude.toFixed(3));
        setState({ isLocating: false, error: null });
        onLocated({
          id: `gps-${lat}-${lon}`,
          name: "Current Location",
          region: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
          country: "GPS",
          lat,
          lon,
          timezone: "auto",
          slug: `coord-${lat.toFixed(2)}-${lon.toFixed(2)}`,
        });
      },
      (geoErr) => {
        let message = "Unable to retrieve your location.";
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          message = "Location permission denied. Search for a city instead.";
        } else if (geoErr.code === geoErr.TIMEOUT) {
          message = "Location lookup timed out. Please try again.";
        }
        setState({ isLocating: false, error: message });
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  }, [onLocated]);

  const clearError = useCallback(() => setState((prev) => ({ ...prev, error: null })), []);

  return { ...state, locate, clearError };
}
