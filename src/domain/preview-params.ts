import { DEMO_FIXTURE_MAP, type DemoFixtureId } from "@/domain/activity/fixtures";
import { isValidIanaTimeZone } from "@/domain/time/local-time";

export type FocusPresetId = "hcmute" | "residence17" | "komorebi";

export const FOCUS_PRESETS: Readonly<
  Record<FocusPresetId, { centerX: number; centerY: number; zoom: number }>
> = Object.freeze({
  hcmute: { centerX: 836, centerY: 265, zoom: 3 },
  residence17: { centerX: 298, centerY: 206, zoom: 4 },
  komorebi: { centerX: 72, centerY: 326, zoom: 3.5 },
});

const hasOwn = Object.prototype.hasOwnProperty;

/** Strict ISO-8601 instant parser requiring explicit UTC Z or ±HH:MM offset */
const STRICT_ISO_INSTANT_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export interface ParsedPreviewParams {
  fixtureId: DemoFixtureId | null;
  focusPreset: FocusPresetId | null;
  pinnedTime: Date | null;
  timeZoneOverride: string | null;
  freezeClock: boolean;
}

/**
 * Safely validates URL preview query parameters using explicit own-property checks.
 * Rejects prototype-chain keys such as `constructor`, `toString`, and `__proto__`.
 */
export function parsePreviewParams(search: string | URLSearchParams): ParsedPreviewParams {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;

  const rawFixture = params.get("fixture");
  const fixtureId =
    rawFixture && hasOwn.call(DEMO_FIXTURE_MAP, rawFixture)
      ? (rawFixture as DemoFixtureId)
      : null;

  const rawFocus = params.get("focus");
  const focusPreset =
    rawFocus && hasOwn.call(FOCUS_PRESETS, rawFocus)
      ? (rawFocus as FocusPresetId)
      : null;

  let pinnedTime: Date | null = null;
  const rawTime = params.get("time");
  if (rawTime && STRICT_ISO_INSTANT_RE.test(rawTime)) {
    const parsed = new Date(rawTime);
    if (!Number.isNaN(parsed.getTime())) {
      pinnedTime = parsed;
    }
  }

  const rawTz = params.get("tz");
  const timeZoneOverride = rawTz && isValidIanaTimeZone(rawTz) ? rawTz.trim() : null;

  const freezeClock = params.get("freezeClock") === "1";

  return {
    fixtureId,
    focusPreset,
    pinnedTime,
    timeZoneOverride,
    freezeClock,
  };
}
