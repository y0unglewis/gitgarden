import { describe, expect, it } from "vitest";
import { classifyActivity } from "@/domain/activity/classify";
import {
  computeStreaks,
  mapGitHubProfileToActivity,
  normalizeGitHubCalendarResponse,
} from "@/domain/github/normalize";
import { validateGitHubUsername } from "@/domain/github/username";
import { parsePreviewParams } from "@/domain/preview-params";
import { buildAlleyScene } from "@/engine/alley-engine";
import { SCENE_CAPS } from "@/engine/layout";
import { getPopulationProfile } from "@/engine/simulation/simulation-engine";

describe("GitHub username validation and normalization", () => {
  it("accepts valid GitHub logins and normalizes casing for cache keys", () => {
    const a = validateGitHubUsername("  Y0ungLewis  ");
    expect(a).toEqual({ valid: true, trimmed: "Y0ungLewis", normalized: "y0unglewis" });

    expect(validateGitHubUsername("a").valid).toBe(true);
    expect(validateGitHubUsername("dev-123-team").valid).toBe(true);
    expect(validateGitHubUsername("a".repeat(39)).valid).toBe(true);
  });

  it("rejects empty, oversized, hyphen-invalid, and prototype-like inputs", () => {
    for (const bad of [
      "",
      "   ",
      "-leading",
      "trailing-",
      "double--hyphen",
      "has space",
      "@octocat",
      "a".repeat(40),
      "__proto__",
      "../secret",
      "user?admin=1",
    ]) {
      expect(validateGitHubUsername(bad).valid, `Expected invalid: ${bad}`).toBe(false);
    }
    expect(validateGitHubUsername(null).valid).toBe(false);
    expect(validateGitHubUsername(123).valid).toBe(false);
  });

  it("validates ?user= query params safely in parsePreviewParams", () => {
    expect(parsePreviewParams("?user=OctoCat").githubUser).toBe("OctoCat");
    expect(parsePreviewParams("?user=bad--name").githubUser).toBeNull();
    expect(parsePreviewParams("?user=bad--name").invalidGithubUser).toBeTruthy();
  });
});

describe("GitHub contribution streak calculation & normalization", () => {
  it("computes streaks across month boundaries, leap years, and early-day zero", () => {
    // Leap year boundary: 2024-02-28 -> 2024-02-29 -> 2024-03-01
    expect(
      computeStreaks([
        { date: "2024-02-28", count: 2 },
        { date: "2024-02-29", count: 1 },
        { date: "2024-03-01", count: 3 },
      ]),
    ).toEqual({ currentStreakDays: 3, longestStreakDays: 3 });

    // Today is 0 but yesterday ended a 3-day streak -> preserves current streak
    expect(
      computeStreaks([
        { date: "2026-05-05", count: 1 },
        { date: "2026-05-06", count: 2 },
        { date: "2026-05-07", count: 0 },
        { date: "2026-05-08", count: 2 },
        { date: "2026-05-09", count: 1 },
        { date: "2026-05-10", count: 0 },
      ]),
    ).toEqual({ currentStreakDays: 2, longestStreakDays: 2 });

    // Gap of 2 days breaks current streak
    expect(
      computeStreaks([
        { date: "2026-05-01", count: 4 },
        { date: "2026-05-02", count: 4 },
        { date: "2026-05-03", count: 4 },
        { date: "2026-05-04", count: 4 },
        { date: "2026-05-08", count: 1 },
        { date: "2026-05-09", count: 0 },
        { date: "2026-05-10", count: 0 },
      ]),
    ).toEqual({ currentStreakDays: 0, longestStreakDays: 4 });

    expect(computeStreaks([])).toEqual({ currentStreakDays: 0, longestStreakDays: 0 });
  });

  it("normalizes empty contribution calendars as zero history (not unavailable)", () => {
    const profile = normalizeGitHubCalendarResponse(
      {
        login: "quiet-dev",
        name: null,
        avatarUrl: "https://avatars.githubusercontent.com/u/2?v=4",
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 0,
            weeks: [
              {
                contributionDays: [
                  { date: "2026-05-09", contributionCount: 0 },
                  { date: "2026-05-10", contributionCount: 0 },
                ],
              },
            ],
          },
        },
      },
      "2026-05-10T12:00:00.000Z",
    );

    expect(profile.isEmptyHistory).toBe(true);
    expect(profile.totalContributions).toBe(0);
    expect(profile.recentContributionCount).toBe(0);

    const activity = mapGitHubProfileToActivity(profile);
    expect(activity.isDemoData).toBe(false);
    expect(activity.source).toBe("github-live");
    expect(activity.availability).toBe("available");
    expect(classifyActivity(activity).tier).toBe("quiet");
  });

  it("normalizes active calendars into recent 14-day counts and preserves deterministic user/date seeding", () => {
    const makeProfile = (login: string, dailyCount: number) => {
      const days = Array.from({ length: 16 }, (_, i) => ({
        date: new Date(Date.UTC(2026, 3, 25 + i)).toISOString().slice(0, 10),
        contributionCount: dailyCount,
      }));
      const weeks = [];
      for (let i = 0; i < days.length; i += 7) {
        weeks.push({ contributionDays: days.slice(i, i + 7) });
      }
      return normalizeGitHubCalendarResponse(
        {
          login,
          name: login,
          avatarUrl: "http://insecure.example.com/avatar.png", // must be dropped (not HTTPS)
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: dailyCount * 16,
              weeks,
            },
          },
        },
        "2026-05-10T12:00:00.000Z",
      );
    };

    const alice = mapGitHubProfileToActivity(makeProfile("Alice", 2));
    const bob = mapGitHubProfileToActivity(makeProfile("Bob", 2));

    expect(alice.avatarUrl).toBeNull();
    expect(alice.recentContributionCount).toBe(28); // 14 * 2
    expect(alice.currentStreakDays).toBe(16);

    const aliceDay1 = buildAlleyScene(alice, { lightingMode: "day", calendarDate: "2026-05-10" });
    const aliceDay1Repeat = buildAlleyScene(alice, { lightingMode: "day", calendarDate: "2026-05-10" });
    const aliceNight = buildAlleyScene(alice, { lightingMode: "night", calendarDate: "2026-05-10" });
    const aliceDay2 = buildAlleyScene(alice, { lightingMode: "day", calendarDate: "2026-05-11" });
    const bobDay1 = buildAlleyScene(bob, { lightingMode: "day", calendarDate: "2026-05-10" });

    expect(aliceDay1Repeat.seed).toBe(aliceDay1.seed);
    expect(aliceNight.seed).toBe(aliceDay1.seed);
    expect(aliceDay2.seed).not.toBe(aliceDay1.seed);
    expect(bobDay1.seed).not.toBe(aliceDay1.seed);

    // Whole-neighborhood mapping gives streak bonus without exceeding caps
    const lowSteady = getPopulationProfile("low", true);
    const lowBase = getPopulationProfile("low", false);
    expect(lowSteady.targetVisitors).toBe(lowBase.targetVisitors + 1);

    // Extreme counts stay bounded
    const extreme = mapGitHubProfileToActivity(makeProfile("PowerDev", 5000));
    const extremeScene = buildAlleyScene(extreme, { calendarDate: "2026-05-10" });
    expect(extremeScene.counts.seatedCustomers).toBeLessThanOrEqual(SCENE_CAPS.MAX_SEATED);
    expect(extremeScene.counts.vehicles).toBeLessThanOrEqual(SCENE_CAPS.MAX_VEHICLES);
    expect(extremeScene.counts.pedestrians).toBeLessThanOrEqual(SCENE_CAPS.MAX_PEDESTRIANS);
  });
});
