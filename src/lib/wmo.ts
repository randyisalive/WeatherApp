import type { WeatherCategory, WeatherCondition } from "../types/weather";

interface WmoEntry {
  label: string;
  category: WeatherCategory;
}

const WMO_CODES: Record<number, WmoEntry> = {
  0: { label: "Clear sky", category: "clear" },
  1: { label: "Mainly clear", category: "clear" },
  2: { label: "Partly cloudy", category: "partly-cloudy" },
  3: { label: "Overcast", category: "cloudy" },
  45: { label: "Fog", category: "fog" },
  48: { label: "Rime fog", category: "fog" },
  51: { label: "Light drizzle", category: "drizzle" },
  53: { label: "Drizzle", category: "drizzle" },
  55: { label: "Dense drizzle", category: "drizzle" },
  56: { label: "Freezing drizzle", category: "freezing-rain" },
  57: { label: "Heavy freezing drizzle", category: "freezing-rain" },
  61: { label: "Light rain", category: "rain" },
  63: { label: "Rain", category: "rain" },
  65: { label: "Heavy rain", category: "rain" },
  66: { label: "Light freezing rain", category: "freezing-rain" },
  67: { label: "Heavy freezing rain", category: "freezing-rain" },
  71: { label: "Light snow", category: "snow" },
  73: { label: "Snow", category: "snow" },
  75: { label: "Heavy snow", category: "snow" },
  77: { label: "Snow grains", category: "snow" },
  80: { label: "Light showers", category: "rain" },
  81: { label: "Rain showers", category: "rain" },
  82: { label: "Violent showers", category: "rain" },
  85: { label: "Snow showers", category: "snow" },
  86: { label: "Heavy snow showers", category: "snow" },
  95: { label: "Thunderstorm", category: "thunderstorm" },
  96: { label: "Thunderstorm with hail", category: "thunderstorm" },
  99: { label: "Severe thunderstorm", category: "thunderstorm" },
};

export function mapWmoCode(code: number, isDay = true): WeatherCondition {
  const entry = WMO_CODES[code] ?? { label: "Variable clouds", category: "partly-cloudy" };
  return {
    code,
    label: entry.label,
    category: entry.category,
    isDay,
  };
}

export function mapWeatherApiCode(code: number, text: string, isDay = true): WeatherCondition {
  let category: WeatherCategory = "partly-cloudy";
  if (code === 1000) category = "clear";
  else if (code === 1003) category = "partly-cloudy";
  else if ([1006, 1009].includes(code)) category = "cloudy";
  else if ([1030, 1135, 1147].includes(code)) category = "fog";
  else if ([1150, 1153, 1168, 1171].includes(code)) category = "drizzle";
  else if ([1063, 1180, 1183, 1186, 1189, 1192, 1195, 1240, 1243, 1246].includes(code)) {
    category = "rain";
  } else if ([1072, 1198, 1201, 1204, 1207, 1249, 1252].includes(code)) {
    category = "freezing-rain";
  } else if (
    [
      1066, 1069, 1114, 1117, 1210, 1213, 1216, 1219, 1222, 1225, 1237, 1255, 1258, 1261, 1264,
    ].includes(code)
  ) {
    category = "snow";
  } else if ([1087, 1273, 1276, 1279, 1282].includes(code)) {
    category = "thunderstorm";
  }
  return { code, label: text, category, isDay };
}
