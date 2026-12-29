import { z } from "zod";
import { ActivityProfileSchema, type ActivityProfile, type DailyContribution } from "../activity/schema";
import {
  NormalizedGitHubProfileSchema,
  type NormalizedGitHubProfile,
} from "./types";

const CalendarDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  contributionCount: z.number().int().min(0).max(100_000),
});

const CalendarWeekSchema = z.object({
  contributionDays: z.array(CalendarDaySchema).max(7),
});

export const GitHubGraphQLUserSchema = z.object({
  login: z.string().min(1).max(39),
  name: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  contributionsCollection: z.object({
    contributionCalendar: z.object({
      totalContributions: z.number().int().min(0),
      weeks: z.array(CalendarWeekSchema).max(60),
    }),
  }),
});
export type GitHubGraphQLUser = z.infer<typeof GitHubGraphQLUserSchema>;

export const GitHubGraphQLPayloadSchema = z.object({
  data: z
    .object({
      user: GitHubGraphQLUserSchema.nullable().optional(),
      rateLimit: z
        .object({
          remaining: z.number().int().min(0).optional(),
          resetAt: z.string().optional(),
        })
        .optional(),
    })
    .nullable()
    .optional(),
  errors: z
    .array(
      z.object({
        type: z.string().optional(),
        message: z.string().optional(),
      }),
    )
    .max(20)
    .optional(),
});
export type GitHubGraphQLPayload = z.infer<typeof GitHubGraphQLPayloadSchema>;

function dateKeyToUtcDayIndex(dateKey: string): number {
  const year = Number.parseInt(dateKey.slice(0, 4), 10);
  const month = Number.parseInt(dateKey.slice(5, 7), 10);
  const day = Number.parseInt(dateKey.slice(8, 10), 10);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Computes current and longest contribution streaks over a calendar series.
 * - Sorts ascending by YYYY-MM-DD and deduplicates by date (preserving original GitHub calendar dates).
 * - If the latest calendar day has 0 contributions (common early in the day), the streak ending
 *   on the immediately preceding consecutive day is preserved so early-day zeroes do not falsely break it.
 */
export function computeStreaks(days: readonly DailyContribution[]): {
  currentStreakDays: number;
  longestStreakDays: number;
} {
  if (days.length === 0) {
    return { currentStreakDays: 0, longestStreakDays: 0 };
  }

  const deduped = new Map<string, number>();
  for (const day of days) {
    deduped.set(day.date, Math.max(0, day.count));
  }

  const sorted = Array.from(deduped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count, dayIndex: dateKeyToUtcDayIndex(date) }));

  let longest = 0;
  let running = 0;
  let prevDayIndex: number | null = null;

  for (const entry of sorted) {
    if (entry.count > 0) {
      if (prevDayIndex !== null && entry.dayIndex - prevDayIndex === 1) {
        running++;
      } else {
        running = 1;
      }
      if (running > longest) {
        longest = running;
      }
      prevDayIndex = entry.dayIndex;
    } else {
      running = 0;
      prevDayIndex = null;
    }
  }

  const last = sorted[sorted.length - 1]!;
  let anchorIndex = -1;
  if (last.count > 0) {
    anchorIndex = sorted.length - 1;
  } else if (sorted.length >= 2) {
    const yesterday = sorted[sorted.length - 2]!;
    if (last.dayIndex - yesterday.dayIndex === 1 && yesterday.count > 0) {
      anchorIndex = sorted.length - 2;
    }
  }

  let current = 0;
  if (anchorIndex >= 0) {
    current = 1;
    let cursorDayIndex = sorted[anchorIndex]!.dayIndex;
    for (let i = anchorIndex - 1; i >= 0; i--) {
      const candidate = sorted[i]!;
      if (candidate.count > 0 && cursorDayIndex - candidate.dayIndex === 1) {
        current++;
        cursorDayIndex = candidate.dayIndex;
      } else {
        break;
      }
    }
  }

  return {
    currentStreakDays: current,
    longestStreakDays: Math.max(longest, current),
  };
}

/**
 * Normalizes a validated GitHub GraphQL user calendar payload into GitHem's
 * canonical profile format. Preserves GitHub's original contribution-calendar dates.
 */
export function normalizeGitHubCalendarResponse(
  rawUser: GitHubGraphQLUser,
  fetchedAt: string,
  options?: { stale?: boolean; staleReason?: string },
): NormalizedGitHubProfile {
  const calendar = rawUser.contributionsCollection.contributionCalendar;
  const dayMap = new Map<string, number>();

  for (const week of calendar.weeks) {
    for (const day of week.contributionDays) {
      dayMap.set(day.date, day.contributionCount);
    }
  }

  const allDays: DailyContribution[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  const fallbackDate = fetchedAt.slice(0, 10);
  const periodStart = allDays[0]?.date ?? fallbackDate;
  const periodEnd = allDays[allDays.length - 1]?.date ?? fallbackDate;

  const recentDailyContributions = allDays.slice(-14);
  const recentContributionCount = recentDailyContributions.reduce(
    (sum, day) => sum + day.count,
    0,
  );
  const { currentStreakDays, longestStreakDays } = computeStreaks(allDays);
  const summedTotal = allDays.reduce((sum, day) => sum + day.count, 0);
  const totalContributions = Math.max(calendar.totalContributions, summedTotal);

  const safeAvatarUrl =
    typeof rawUser.avatarUrl === "string" && rawUser.avatarUrl.startsWith("https://")
      ? rawUser.avatarUrl
      : null;

  const safeDisplayName =
    typeof rawUser.name === "string" && rawUser.name.trim().length > 0
      ? rawUser.name.trim().slice(0, 80)
      : null;

  return NormalizedGitHubProfileSchema.parse({
    username: rawUser.login,
    displayName: safeDisplayName,
    avatarUrl: safeAvatarUrl,
    totalContributions,
    recentContributionCount,
    currentStreakDays,
    longestStreakDays,
    recentDailyContributions,
    periodStart,
    periodEnd,
    isEmptyHistory: totalContributions === 0,
    fetchedAt,
    stale: options?.stale ?? false,
    staleReason: options?.staleReason,
    source: "github-graphql",
  });
}

/**
 * Maps a normalized public GitHub profile into GitHem's shared ActivityProfile model
 * consumed by the existing alley scene engine and HUD.
 */
export function mapGitHubProfileToActivity(profile: NormalizedGitHubProfile): ActivityProfile {
  const shortCount = profile.isEmptyHistory ? "0" : String(profile.recentContributionCount);

  return ActivityProfileSchema.parse({
    id: `github:${profile.username.toLowerCase()}`,
    label: profile.displayName ?? `@${profile.username}`,
    shortLabel: `@${profile.username} (${shortCount})`,
    username: profile.username,
    displayName: profile.displayName,
    avatarUrl: profile.avatarUrl,
    recentContributionCount: profile.recentContributionCount,
    totalPeriodContributions: profile.totalContributions,
    periodStart: profile.periodStart,
    periodEnd: profile.periodEnd,
    currentStreakDays: profile.currentStreakDays,
    longestStreakDays: profile.longestStreakDays,
    recentDailyContributions: profile.recentDailyContributions,
    availability: "available",
    source: "github-live",
    isDemoData: false,
    stale: profile.stale,
    referenceTimestamp: profile.fetchedAt,
    description: profile.isEmptyHistory
      ? "Public GitHub contribution calendar shows no recorded contributions in the returned period."
      : `Public GitHub contribution activity (${profile.periodStart} to ${profile.periodEnd}). Counts represent public contributions, not commit counts.`,
  });
}
