import { ActivityProfile, ActivityProfileSchema } from "./schema";

const REF_TIME = "2026-12-28T10:00:00.000Z";

function makeDailySeries(counts: number[]): Array<{ date: string; count: number }> {
  // 14 consecutive days ending on 2026-12-28
  const base = Date.UTC(2026, 11, 28);
  return counts.map((count, idx) => {
    const dayOffset = counts.length - 1 - idx;
    const d = new Date(base - dayOffset * 86_400_000);
    return {
      date: d.toISOString().slice(0, 10),
      count,
    };
  });
}

const RAW_FIXTURES: ActivityProfile[] = [
  {
    id: "no-activity",
    label: "No Recent Activity",
    shortLabel: "Quiet (0)",
    username: "an-nguyen-demo",
    recentContributionCount: 0,
    currentStreakDays: 0,
    longestStreakDays: 6,
    recentDailyContributions: makeDailySeries([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
    availability: "available",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "Zero recent contributions: the café shutter is drawn and plastic stools are stacked neatly.",
  },
  {
    id: "low-activity",
    label: "Low Activity",
    shortLabel: "Low (7)",
    username: "minh-tran-demo",
    recentContributionCount: 7,
    currentStreakDays: 2,
    longestStreakDays: 5,
    recentDailyContributions: makeDailySeries([0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 1, 0, 1, 1]),
    availability: "available",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "A calm morning with the awning down, a dripping phin, and one or two early regulars.",
  },
  {
    id: "medium-activity",
    label: "Medium Activity",
    shortLabel: "Medium (24)",
    username: "lewis-hem-demo",
    recentContributionCount: 24,
    currentStreakDays: 5,
    longestStreakDays: 11,
    recentDailyContributions: makeDailySeries([1, 2, 0, 3, 1, 2, 1, 0, 2, 3, 2, 2, 3, 2]),
    availability: "available",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "An everyday Saigon rhythm: seated neighbors, parked motorbikes, and a pedestrian passing by.",
  },
  {
    id: "high-activity",
    label: "High Activity",
    shortLabel: "High (68)",
    username: "linh-pham-demo",
    recentContributionCount: 68,
    currentStreakDays: 9,
    longestStreakDays: 13,
    recentDailyContributions: makeDailySeries([4, 6, 3, 5, 7, 4, 3, 5, 6, 4, 5, 6, 4, 6]),
    availability: "available",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "A bustling but balanced sidewalk café with every table occupied and parked bikes along the curb.",
  },
  {
    id: "long-streak",
    label: "Long Streak",
    shortLabel: "Streak (28d)",
    username: "tuan-vo-demo",
    recentContributionCount: 42,
    currentStreakDays: 28,
    longestStreakDays: 34,
    recentDailyContributions: makeDailySeries([3, 2, 4, 3, 2, 3, 4, 2, 3, 4, 3, 2, 3, 4]),
    availability: "available",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "A sustained 28-day contribution streak adds festive string lights, a blossom pot, and a café board.",
  },
  {
    id: "unavailable",
    label: "Unavailable Data",
    shortLabel: "Unavailable",
    username: "unknown-demo",
    recentContributionCount: null,
    currentStreakDays: null,
    longestStreakDays: null,
    recentDailyContributions: [],
    availability: "unavailable",
    source: "demo-fixture",
    isDemoData: true,
    referenceTimestamp: REF_TIME,
    description: "When activity data cannot be fetched, the alley renders a calm neutral standby scene.",
  },
];

// Validate every fixture at module load so invalid demo data fails immediately
export const DEMO_FIXTURES: readonly ActivityProfile[] = RAW_FIXTURES.map((fixture) =>
  ActivityProfileSchema.parse(fixture),
);

export type DemoFixtureId =
  | "no-activity"
  | "low-activity"
  | "medium-activity"
  | "high-activity"
  | "long-streak"
  | "unavailable";

export const DEFAULT_FIXTURE_ID: DemoFixtureId = "medium-activity";

export const DEMO_FIXTURE_MAP: Record<DemoFixtureId, ActivityProfile> = {
  "no-activity": DEMO_FIXTURES[0]!,
  "low-activity": DEMO_FIXTURES[1]!,
  "medium-activity": DEMO_FIXTURES[2]!,
  "high-activity": DEMO_FIXTURES[3]!,
  "long-streak": DEMO_FIXTURES[4]!,
  unavailable: DEMO_FIXTURES[5]!,
};
