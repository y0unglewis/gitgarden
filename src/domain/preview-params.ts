import { DEMO_FIXTURE_MAP, type DemoFixtureId } from "@/domain/activity/fixtures";
import { validateGitHubUsername } from "@/domain/github/username";
import { isValidIanaTimeZone } from "@/domain/time/local-time";

export type FocusPresetId = "hcmute" | "residence17" | "komorebi";
export type HdFocusPresetId =
  | "komorebi"
  | "grocery"
  | "residence17"
  | "cafe"
  | "repair"
  | "hem18"
  | "hcmute"
  | "busstop";

export const FOCUS_PRESETS: Readonly<
  Record<FocusPresetId, { centerX: number; centerY: number; zoom: number }>
> = Object.freeze({
  hcmute: { centerX: 836, centerY: 265, zoom: 3 },
  residence17: { centerX: 298, centerY: 206, zoom: 4 },
  komorebi: { centerX: 72, centerY: 326, zoom: 3.5 },
});

const HD_FOCUS_KEYS: Readonly<Record<HdFocusPresetId, true>> = Object.freeze({
  komorebi: true,
  grocery: true,
  residence17: true,
  cafe: true,
  repair: true,
  hem18: true,
  hcmute: true,
  busstop: true,
});

const hasOwn = Object.prototype.hasOwnProperty;

/** Strict ISO-8601 instant parser requiring explicit UTC Z or ±HH:MM offset */
const STRICT_ISO_INSTANT_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export interface ParsedPreviewParams {
  fixtureId: DemoFixtureId | null;
  focusPreset: FocusPresetId | null;
  hdFocusPreset: HdFocusPresetId | null;
  pinnedTime: Date | null;
  timeZoneOverride: string | null;
  freezeClock: boolean;
  githubUser: string | null;
  invalidGithubUser: string | null;
  artMode: "legacy" | "hd";
}

/**
 * Safely validates URL preview and user query parameters using explicit own-property checks.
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
  const hdFocusPreset =
    rawFocus && hasOwn.call(HD_FOCUS_KEYS, rawFocus)
      ? (rawFocus as HdFocusPresetId)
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
  const artMode: "legacy" | "hd" = params.get("art") === "legacy" ? "legacy" : "hd";

  let githubUser: string | null = null;
  let invalidGithubUser: string | null = null;
  const rawUser = params.get("user");
  if (rawUser !== null && rawUser.trim().length > 0) {
    const check = validateGitHubUsername(rawUser);
    if (check.valid) {
      githubUser = check.trimmed;
    } else {
      invalidGithubUser = check.reason;
    }
  }

  return {
    fixtureId,
    focusPreset,
    hdFocusPreset,
    pinnedTime,
    timeZoneOverride,
    freezeClock,
    githubUser,
    invalidGithubUser,
    artMode,
  };
}
