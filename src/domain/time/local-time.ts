export type LightingPeriod = "dawn" | "day" | "dusk" | "night";

export interface Clock {
  now(): Date;
}

export const systemClock: Clock = {
  now: () => new Date(),
};

export interface TimezoneOption {
  id: string;
  label: string;
  region: string;
}

export const COMMON_TIMEZONES: readonly TimezoneOption[] = [
  { id: "Asia/Ho_Chi_Minh", label: "Ho Chi Minh City (UTC+7)", region: "Asia" },
  { id: "Asia/Tokyo", label: "Tokyo (UTC+9)", region: "Asia" },
  { id: "Asia/Kolkata", label: "Kolkata (UTC+5:30)", region: "Asia" },
  { id: "Asia/Kathmandu", label: "Kathmandu (UTC+5:45)", region: "Asia" },
  { id: "UTC", label: "UTC (UTC+0)", region: "UTC" },
  { id: "Europe/London", label: "London (GMT/BST)", region: "Europe" },
  { id: "Europe/Paris", label: "Paris (CET/CEST)", region: "Europe" },
  { id: "America/New_York", label: "New York (ET)", region: "Americas" },
  { id: "America/Los_Angeles", label: "Los Angeles (PT)", region: "Americas" },
  { id: "Australia/Adelaide", label: "Adelaide (ACST/ACDT)", region: "Oceania" },
  { id: "Australia/Sydney", label: "Sydney (AEST/AEDT)", region: "Oceania" },
] as const;

export interface ResolvedTimeZone {
  timeZone: string;
  source: "device" | "custom" | "fallback";
  fellBackFromInvalid: boolean;
}

export interface LocalTimeSnapshot {
  timeZone: string;
  source: "device" | "custom" | "fallback";
  isoDate: string;
  hour: number;
  minute: number;
  second: number;
  formattedHour: string;
  formattedTime: string;
  lightingPeriod: LightingPeriod;
}

const DISALLOWED_TZ_KEYS = new Set(["__proto__", "constructor", "prototype", "toString", "valueOf"]);

/**
 * Validates an IANA timezone string using native Intl.DateTimeFormat.
 * Rejects prototype-like keys, empty strings, whitespace-only values, and unsupported identifiers.
 */
export function isValidIanaTimeZone(candidate: unknown): candidate is string {
  if (typeof candidate !== "string") return false;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.length > 64 || DISALLOWED_TZ_KEYS.has(trimmed)) {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns the device-local IANA timezone when available and valid, or "UTC" as a safe fallback.
 */
export function getDeviceTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidIanaTimeZone(resolved) ? resolved : "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * Resolves a preferred timezone string against the device timezone with safe fallback.
 */
export function resolveTimeZone(preferredTimeZone?: string | null): ResolvedTimeZone {
  if (!preferredTimeZone || preferredTimeZone === "device") {
    const deviceTz = getDeviceTimeZone();
    return {
      timeZone: deviceTz,
      source: deviceTz === "UTC" ? "fallback" : "device",
      fellBackFromInvalid: false,
    };
  }

  const trimmed = preferredTimeZone.trim();
  if (isValidIanaTimeZone(trimmed)) {
    return {
      timeZone: trimmed,
      source: "custom",
      fellBackFromInvalid: false,
    };
  }

  return {
    timeZone: getDeviceTimeZone(),
    source: "fallback",
    fellBackFromInvalid: true,
  };
}

/**
 * Artistic local-time lighting periods (not astronomical sunrise/sunset calculations):
 * - dawn:  05:00-06:59
 * - day:   07:00-16:59
 * - dusk:  17:00-18:59
 * - night: 19:00-04:59
 */
export function getLightingPeriodForHour(hour: number): LightingPeriod {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h <= 6) return "dawn";
  if (h >= 7 && h <= 16) return "day";
  if (h >= 17 && h <= 18) return "dusk";
  return "night";
}

interface LocalDateTimeParts {
  year: string;
  month: string;
  day: string;
  hour: number;
  minute: number;
  second: number;
}

function extractLocalParts(date: Date, timeZone: string): LocalDateTimeParts {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  let year = "1970";
  let month = "01";
  let day = "01";
  let hour = 0;
  let minute = 0;
  let second = 0;

  for (const part of parts) {
    if (part.type === "year") year = part.value;
    else if (part.type === "month") month = part.value;
    else if (part.type === "day") day = part.value;
    else if (part.type === "hour") hour = Number.parseInt(part.value, 10) % 24;
    else if (part.type === "minute") minute = Number.parseInt(part.value, 10);
    else if (part.type === "second") second = Number.parseInt(part.value, 10);
  }

  return { year, month, day, hour, minute, second };
}

/**
 * Computes a complete timezone-aware local time snapshot using native Intl APIs.
 * Correctly handles half-hour offsets (+05:30), quarter-hour offsets (+05:45),
 * and daylight-saving transitions.
 */
export function getLocalTimeSnapshot(
  date: Date,
  preferredTimeZone?: string | null,
): LocalTimeSnapshot {
  const resolved = resolveTimeZone(preferredTimeZone);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = extractLocalParts(safeDate, resolved.timeZone);
  const isoDate = `${parts.year}-${parts.month}-${parts.day}`;
  const formattedHour = `${String(parts.hour).padStart(2, "0")}h`;
  const formattedTime = `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;

  return {
    timeZone: resolved.timeZone,
    source: resolved.source,
    isoDate,
    hour: parts.hour,
    minute: parts.minute,
    second: parts.second,
    formattedHour,
    formattedTime,
    lightingPeriod: getLightingPeriodForHour(parts.hour),
  };
}

/**
 * Computes milliseconds until the next local-hour boundary in the given timezone.
 * Uses binary search when minutes aren't aligned to UTC (e.g. +05:30, +05:45) or around DST shifts.
 * Adds a small +250ms buffer so fired timers land cleanly inside the new hour,
 * clamped to [1_000, 3_600_500] ms.
 */
export function computeMsUntilNextHourBoundary(
  date: Date,
  preferredTimeZone?: string | null,
): number {
  const resolved = resolveTimeZone(preferredTimeZone);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const nowMs = safeDate.getTime();
  const current = extractLocalParts(safeDate, resolved.timeZone);

  const hourChanged = (candidateMs: number): boolean => {
    const next = extractLocalParts(new Date(candidateMs), resolved.timeZone);
    return (
      next.hour !== current.hour ||
      next.day !== current.day ||
      next.month !== current.month ||
      next.year !== current.year
    );
  };

  // Coarse estimate from remaining minutes/seconds in the current local hour
  const remainingInCurrentHourMs =
    ((59 - current.minute) * 60 + (60 - current.second)) * 1000 - safeDate.getMilliseconds();

  // Check if a DST transition or offset quirk shifts the hour boundary earlier than 60 min
  let low = nowMs + 1000;
  let high = nowMs + Math.max(2000, Math.min(3_600_000, remainingInCurrentHourMs + 2000));

  if (!hourChanged(high)) {
    // Expand up to 75 min if a DST fallback kept the same wall-clock hour label
    const fallbackHigh = nowMs + 75 * 60 * 1000;
    if (!hourChanged(fallbackHigh)) {
      return 3_600_250;
    }
    high = fallbackHigh;
  }

  // Binary search to ~500ms precision (at most ~13 iterations, O(log N))
  while (high - low > 500) {
    const mid = Math.floor((low + high) / 2);
    if (hourChanged(mid)) {
      high = mid;
    } else {
      low = mid;
    }
  }

  const delayMs = high - nowMs + 250;
  return Math.max(1000, Math.min(3_600_500, delayMs));
}

export function loadStoredTimeZone(storageKey: string): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(storageKey);
    if (!raw || raw === "device") return null;
    return isValidIanaTimeZone(raw) ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveStoredTimeZone(storageKey: string, timeZone: string | null): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    if (!timeZone || timeZone === "device") {
      window.localStorage.removeItem(storageKey);
      return;
    }
    if (isValidIanaTimeZone(timeZone)) {
      window.localStorage.setItem(storageKey, timeZone.trim());
    }
  } catch {
    // Ignore storage quota or private-mode security errors
  }
}

export function getLightingPeriodLabel(period: LightingPeriod): string {
  switch (period) {
    case "dawn":
      return "Dawn";
    case "day":
      return "Day";
    case "dusk":
      return "Dusk";
    case "night":
      return "Night";
  }
}

/**
 * Formats the public hourly atmosphere badge without implying a live minute-by-minute clock.
 * Example: `17h · Dusk`
 */
export function formatHourlyAtmosphereLabel(
  snapshot: Pick<LocalTimeSnapshot, "formattedHour" | "lightingPeriod">,
): string {
  return `${snapshot.formattedHour} · ${getLightingPeriodLabel(snapshot.lightingPeriod)}`;
}
