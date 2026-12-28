import type { PressureTrend } from "../types/weather";

export interface MoonInfo {
  phase: number; // 0..1 (0 = new, 0.5 = full)
  name: string;
  illuminationPct: number;
}

/**
 * Synodic moon phase approximation anchored to a known new moon (2000-01-06 18:14 UTC).
 */
export function getMoonPhase(date: Date = new Date()): MoonInfo {
  const synodicPeriod = 29.53058867;
  const knownNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const daysSince = (date.getTime() - knownNewMoonMs) / 86_400_000;
  const phase = ((daysSince % synodicPeriod) + synodicPeriod) % synodicPeriod / synodicPeriod;
  const illuminationPct = Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100);

  let name = "New Moon";
  if (phase < 0.03 || phase >= 0.97) name = "New Moon";
  else if (phase < 0.22) name = "Waxing Crescent";
  else if (phase < 0.28) name = "First Quarter";
  else if (phase < 0.47) name = "Waxing Gibbous";
  else if (phase < 0.53) name = "Full Moon";
  else if (phase < 0.72) name = "Waning Gibbous";
  else if (phase < 0.78) name = "Last Quarter";
  else name = "Waning Crescent";

  return { phase, name, illuminationPct };
}

export function getUvCategory(uv: number): { label: string; advice: string; tone: string } {
  if (uv < 3) {
    return { label: "Low", advice: "Minimal protection needed for brief exposure.", tone: "low" };
  }
  if (uv < 6) {
    return { label: "Moderate", advice: "Wear sunglasses and SPF 30+ around midday.", tone: "moderate" };
  }
  if (uv < 8) {
    return { label: "High", advice: "Seek shade between 10 AM and 4 PM; apply SPF 30+.", tone: "high" };
  }
  if (uv < 11) {
    return {
      label: "Very High",
      advice: "Limit midday sun; use protective clothing and SPF 50+.",
      tone: "very-high",
    };
  }
  return {
    label: "Extreme",
    advice: "Avoid direct sun during peak hours; full protection required.",
    tone: "extreme",
  };
}

export function getDewPointComfort(dewPointC: number): string {
  if (dewPointC < 10) return "Dry & crisp";
  if (dewPointC < 16) return "Comfortable";
  if (dewPointC < 19) return "Slightly humid";
  if (dewPointC < 22) return "Humid & sticky";
  if (dewPointC < 25) return "Oppressive";
  return "Severely oppressive";
}

export function getVisibilityLabel(visibilityKm: number): string {
  if (visibilityKm >= 16) return "Unlimited";
  if (visibilityKm >= 10) return "Clear";
  if (visibilityKm >= 5) return "Moderate";
  if (visibilityKm >= 2) return "Hazy";
  return "Poor";
}

export function calculatePressureTrend(currentHpa: number, threeHoursAgoHpa?: number): PressureTrend {
  if (threeHoursAgoHpa === undefined || !Number.isFinite(threeHoursAgoHpa)) return "steady";
  const diff = currentHpa - threeHoursAgoHpa;
  if (diff >= 1.2) return "rising";
  if (diff <= -1.2) return "falling";
  return "steady";
}

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.max(0, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return `${hours}h ${mins}m`;
}

export function formatDaylightDelta(deltaSec: number): string {
  const absMin = Math.abs(Math.round(deltaSec / 60));
  if (absMin === 0) return "Same as yesterday";
  const sign = deltaSec > 0 ? "+" : "−";
  return `${sign}${absMin}m vs yesterday`;
}

export function getLocalHour(isoLocal: string): number {
  const match = isoLocal.match(/T(\d{2}):/);
  return match ? Number(match[1]) : 12;
}

export function getTimeOfDayBand(
  currentIso: string,
  sunriseIso?: string,
  sunsetIso?: string
): "dawn" | "day" | "dusk" | "night" {
  const toMinutes = (iso: string): number => {
    const match = iso.match(/T(\d{2}):(\d{2})/);
    if (!match) return 720;
    return Number(match[1]) * 60 + Number(match[2]);
  };
  const nowMin = toMinutes(currentIso);
  const sunriseMin = sunriseIso ? toMinutes(sunriseIso) : 360;
  const sunsetMin = sunsetIso ? toMinutes(sunsetIso) : 1080;

  if (nowMin >= sunriseMin - 45 && nowMin <= sunriseMin + 50) return "dawn";
  if (nowMin >= sunsetMin - 55 && nowMin <= sunsetMin + 45) return "dusk";
  if (nowMin > sunriseMin + 50 && nowMin < sunsetMin - 55) return "day";
  return "night";
}

export function formatHourLabel(isoLocal: string, isNow = false): string {
  if (isNow) return "Now";
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoLocal;
  const hour24 = Number(match[1]);
  const period = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}${period}`;
}

export function formatClockTime(isoLocal: string): string {
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoLocal;
  return `${match[1]}:${match[2]}`;
}

export function formatDayLabel(dateIso: string, index: number): { short: string; date: string } {
  const parts = dateIso.split("-").map(Number);
  const year = parts[0] ?? 2026;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const dt = new Date(Date.UTC(year, month, day));
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" }).format(dt);
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt);
  if (index === 0) return { short: "Today", date: dateLabel };
  if (index === 1) return { short: "Tomorrow", date: dateLabel };
  return { short: weekday, date: dateLabel };
}

export function formatLiveTime(timezone: string, date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function slugifyLocation(name: string, countryCode?: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return countryCode ? `${base}-${countryCode.toLowerCase()}` : base || "location";
}
