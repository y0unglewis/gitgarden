import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parsePreviewParams } from "@/domain/preview-params";
import {
  computeMsUntilNextHourBoundary,
  formatHourlyAtmosphereLabel,
  getDeviceTimeZone,
  getLightingPeriodForHour,
  getLocalTimeSnapshot,
  isValidIanaTimeZone,
  resolveTimeZone,
} from "@/domain/time/local-time";

describe("Local time domain module", () => {
  it("maps every lighting period boundary accurately", () => {
    expect(getLightingPeriodForHour(4)).toBe("night");
    expect(getLightingPeriodForHour(5)).toBe("dawn");
    expect(getLightingPeriodForHour(6)).toBe("dawn");
    expect(getLightingPeriodForHour(7)).toBe("day");
    expect(getLightingPeriodForHour(16)).toBe("day");
    expect(getLightingPeriodForHour(17)).toBe("dusk");
    expect(getLightingPeriodForHour(18)).toBe("dusk");
    expect(getLightingPeriodForHour(19)).toBe("night");
    expect(getLightingPeriodForHour(0)).toBe("night");
    expect(getLightingPeriodForHour(23)).toBe("night");
  });

  it("formats honest hourly atmosphere labels without minute-by-minute claims", () => {
    const cases: Array<{ iso: string; expectedHour: string; expectedLabel: string }> = [
      { iso: "2026-05-10T00:42:00Z", expectedHour: "00h", expectedLabel: "00h · Night" },
      { iso: "2026-05-10T05:15:00Z", expectedHour: "05h", expectedLabel: "05h · Dawn" },
      { iso: "2026-05-10T12:59:00Z", expectedHour: "12h", expectedLabel: "12h · Day" },
      { iso: "2026-05-10T17:01:00Z", expectedHour: "17h", expectedLabel: "17h · Dusk" },
      { iso: "2026-05-10T21:30:00Z", expectedHour: "21h", expectedLabel: "21h · Night" },
    ];
    for (const c of cases) {
      const snap = getLocalTimeSnapshot(new Date(c.iso), "UTC");
      expect(snap.formattedHour).toBe(c.expectedHour);
      expect(formatHourlyAtmosphereLabel(snap)).toBe(c.expectedLabel);
    }
  });

  it("validates IANA timezones and safely rejects invalid or prototype keys", () => {
    expect(isValidIanaTimeZone("Asia/Ho_Chi_Minh")).toBe(true);
    expect(isValidIanaTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidIanaTimeZone("Asia/Kathmandu")).toBe(true);
    expect(isValidIanaTimeZone("UTC")).toBe(true);
    expect(isValidIanaTimeZone("")).toBe(false);
    expect(isValidIanaTimeZone("Mars/Olympus_Mons")).toBe(false);
    expect(isValidIanaTimeZone("__proto__")).toBe(false);
    expect(isValidIanaTimeZone("constructor")).toBe(false);
    expect(isValidIanaTimeZone("toString")).toBe(false);

    const invalid = resolveTimeZone("Invalid/Zone");
    expect(invalid.fellBackFromInvalid).toBe(true);
    expect(invalid.timeZone).toBe(getDeviceTimeZone());
  });

  it("handles half-hour (+05:30) and quarter-hour (+05:45) UTC offsets and next-hour scheduling", () => {
    // 2026-05-10T10:20:00Z -> Kolkata is 15:50 (40m left), Kathmandu is 16:05 (55m left)
    const instant = new Date("2026-05-10T10:20:00Z");

    const kolkata = getLocalTimeSnapshot(instant, "Asia/Kolkata");
    expect(kolkata.formattedTime).toBe("15:50");
    expect(kolkata.lightingPeriod).toBe("day");
    const kolkataDelay = computeMsUntilNextHourBoundary(instant, "Asia/Kolkata");
    expect(kolkataDelay).toBeGreaterThan(9.5 * 60 * 1000);
    expect(kolkataDelay).toBeLessThan(10.5 * 60 * 1000);

    const kathmandu = getLocalTimeSnapshot(instant, "Asia/Kathmandu");
    expect(kathmandu.formattedTime).toBe("16:05");
    expect(kathmandu.lightingPeriod).toBe("day");
    const kathmanduDelay = computeMsUntilNextHourBoundary(instant, "Asia/Kathmandu");
    expect(kathmanduDelay).toBeGreaterThan(54 * 60 * 1000);
    expect(kathmanduDelay).toBeLessThan(56 * 60 * 1000);
  });

  it("handles daylight-saving spring-forward and fall-back transitions cleanly", () => {
    // America/New_York spring forward 2026-03-08: 01:59 EST -> 03:00 EDT (1 minute later)
    const beforeSpring = new Date("2026-03-08T06:59:00Z");
    const snapBefore = getLocalTimeSnapshot(beforeSpring, "America/New_York");
    expect(snapBefore.formattedTime).toBe("01:59");
    expect(computeMsUntilNextHourBoundary(beforeSpring, "America/New_York")).toBeLessThan(90_000);

    const afterSpring = new Date("2026-03-08T07:00:00Z");
    expect(getLocalTimeSnapshot(afterSpring, "America/New_York").formattedTime).toBe("03:00");

    // America/New_York fall back 2026-11-01: 01:30 EDT (05:30Z) repeats as 01:30 EST (06:30Z)
    // At 01:30 EDT, 02:00 EST is 90 real minutes away (timer is safely bounded to ~60m).
    const beforeFall = new Date("2026-11-01T05:30:00Z");
    expect(getLocalTimeSnapshot(beforeFall, "America/New_York").formattedTime).toBe("01:30");
    const fallEdtDelay = computeMsUntilNextHourBoundary(beforeFall, "America/New_York");
    expect(fallEdtDelay).toBeGreaterThanOrEqual(59 * 60 * 1000);
    expect(fallEdtDelay).toBeLessThanOrEqual(3_600_500);

    // At 01:30 EST (second 01:xx), 02:00 EST is exactly 30 minutes away.
    const afterFall = new Date("2026-11-01T06:30:00Z");
    expect(getLocalTimeSnapshot(afterFall, "America/New_York").formattedTime).toBe("01:30");
    const fallEstDelay = computeMsUntilNextHourBoundary(afterFall, "America/New_York");
    expect(fallEstDelay).toBeGreaterThan(29 * 60 * 1000);
    expect(fallEstDelay).toBeLessThan(31 * 60 * 1000);
  });

  it("detects local midnight and timezone calendar-date boundary crossings", () => {
    const preMidnight = new Date("2026-05-10T16:59:30Z"); // 23:59:30 in Asia/Ho_Chi_Minh (+07)
    const hcmPre = getLocalTimeSnapshot(preMidnight, "Asia/Ho_Chi_Minh");
    expect(hcmPre.isoDate).toBe("2026-05-10");
    expect(hcmPre.formattedTime).toBe("23:59");
    expect(hcmPre.lightingPeriod).toBe("night");

    const postMidnight = new Date("2026-05-10T17:00:05Z"); // 00:00:05 next day in Asia/Ho_Chi_Minh
    const hcmPost = getLocalTimeSnapshot(postMidnight, "Asia/Ho_Chi_Minh");
    expect(hcmPost.isoDate).toBe("2026-05-11");
    expect(hcmPost.formattedTime).toBe("00:00");

    // Same instant in America/Los_Angeles is still 2026-05-10 daytime
    const laSameInstant = getLocalTimeSnapshot(postMidnight, "America/Los_Angeles");
    expect(laSameInstant.isoDate).toBe("2026-05-10");
    expect(laSameInstant.lightingPeriod).toBe("day");
  });
});

describe("Safe preview query parameter validation & asset cache headers", () => {
  it("accepts valid fixture/focus/time/tz params and rejects prototype-chain keys", () => {
    const valid = parsePreviewParams(
      "?fixture=high-activity&focus=hcmute&time=2026-05-10T12:00:00Z&tz=Asia/Tokyo&freezeClock=1",
    );
    expect(valid.fixtureId).toBe("high-activity");
    expect(valid.focusPreset).toBe("hcmute");
    expect(valid.pinnedTime?.toISOString()).toBe("2026-05-10T12:00:00.000Z");
    expect(valid.timeZoneOverride).toBe("Asia/Tokyo");
    expect(valid.freezeClock).toBe(true);

    for (const badKey of ["constructor", "toString", "__proto__", "hasOwnProperty", "unknown"]) {
      const parsed = parsePreviewParams(`?fixture=${badKey}&focus=${badKey}&tz=${badKey}`);
      expect(parsed.fixtureId).toBeNull();
      expect(parsed.focusPreset).toBeNull();
      expect(parsed.timeZoneOverride).toBeNull();
    }

    const badTime = parsePreviewParams("?time=not-a-date");
    expect(badTime.pinnedTime).toBeNull();
    const ambigTime = parsePreviewParams("?time=2026-05-10T12:00:00");
    expect(ambigTime.pinnedTime).toBeNull();
  });

  it("removes immutable cache policy from mutable sprite URLs while keeping hashed static assets immutable", () => {
    const headersPath = resolve(process.cwd(), "public/_headers");
    const content = readFileSync(headersPath, "utf8");

    const assetsBlockMatch = content.match(/\/assets\/alley-v1\/\*[\s\S]*?(?=\n\S|\s*$)/);
    expect(assetsBlockMatch).not.toBeNull();
    expect(assetsBlockMatch![0]).not.toContain("immutable");
    expect(assetsBlockMatch![0]).toContain("must-revalidate");

    const nextStaticBlockMatch = content.match(/\/_next\/static\/\*[\s\S]*?(?=\n\S|\s*$)/);
    expect(nextStaticBlockMatch).not.toBeNull();
    expect(nextStaticBlockMatch![0]).toContain("immutable");
  });
});
