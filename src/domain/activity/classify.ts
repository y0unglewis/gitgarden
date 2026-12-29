import {
  ActivityProfile,
  ActivityThresholds,
  ActivityThresholdsSchema,
} from "./schema";

export const DEFAULT_ACTIVITY_THRESHOLDS: ActivityThresholds = {
  zeroMax: 0,
  lowMax: 12,
  mediumMax: 35,
  longStreakMinDays: 14,
};

export type ActivityTier = "unavailable" | "quiet" | "low" | "medium" | "high";

export interface ActivityClassification {
  tier: ActivityTier;
  hasLongStreak: boolean;
  summaryLabel: string;
  moodVietnamese: string;
}

export function classifyActivity(
  profile: ActivityProfile,
  thresholds: ActivityThresholds = DEFAULT_ACTIVITY_THRESHOLDS,
): ActivityClassification {
  const validThresholds = ActivityThresholdsSchema.parse(thresholds);

  if (profile.availability === "unavailable" || profile.recentContributionCount === null) {
    return {
      tier: "unavailable",
      hasLongStreak: false,
      summaryLabel: "Activity data unavailable",
      moodVietnamese: "Quán mở hờ, chờ tin đầu ngõ.",
    };
  }

  const count = profile.recentContributionCount;
  const streak = profile.currentStreakDays ?? 0;
  const hasLongStreak = streak >= validThresholds.longStreakMinDays;

  if (count <= validThresholds.zeroMax) {
    return {
      tier: "quiet",
      hasLongStreak: false,
      summaryLabel: "Quiet alley — café resting",
      moodVietnamese: "Con hẻm yên tĩnh, ghế nhựa xếp gọn.",
    };
  }

  if (count <= validThresholds.lowMax) {
    return {
      tier: "low",
      hasLongStreak,
      summaryLabel: hasLongStreak ? "Steady quiet morning" : "Light activity — morning brew",
      moodVietnamese: "Vài ly cà phê sáng, gió lùa qua hiên.",
    };
  }

  if (count <= validThresholds.mediumMax) {
    return {
      tier: "medium",
      hasLongStreak,
      summaryLabel: hasLongStreak ? "Steady rhythm & streak" : "Moderate activity — neighborhood chat",
      moodVietnamese: "Hẻm rộn ràng vừa đủ, phin nhỏ giọt đều.",
    };
  }

  return {
    tier: "high",
    hasLongStreak,
    summaryLabel: hasLongStreak ? "Vibrant alley & long streak" : "Lively alley — full café tables",
    moodVietnamese: hasLongStreak
      ? "Hẻm sáng đèn ấm áp, ngày nối ngày bền bỉ."
      : "Cả con hẻm đông vui, mùi sữa đá lan xa.",
  };
}
