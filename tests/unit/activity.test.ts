import { describe, expect, it } from "vitest";
import { classifyActivity, DEFAULT_ACTIVITY_THRESHOLDS } from "@/domain/activity/classify";
import { DEMO_FIXTURE_MAP, DEMO_FIXTURES } from "@/domain/activity/fixtures";
import { ActivityProfileSchema } from "@/domain/activity/schema";

describe("Activity model validation & classification", () => {
  it("validates all six demo fixtures strictly", () => {
    expect(DEMO_FIXTURES).toHaveLength(6);
    for (const fixture of DEMO_FIXTURES) {
      const parsed = ActivityProfileSchema.safeParse(fixture);
      expect(parsed.success, `Fixture ${fixture.id} should be valid`).toBe(true);
      expect(fixture.isDemoData).toBe(true);
      expect(fixture.source).toBe("demo-fixture");
    }
  });

  it("distinguishes zero activity from unavailable data", () => {
    const zero = DEMO_FIXTURE_MAP["no-activity"];
    const unavailable = DEMO_FIXTURE_MAP.unavailable;

    expect(zero.availability).toBe("available");
    expect(zero.recentContributionCount).toBe(0);
    expect(unavailable.availability).toBe("unavailable");
    expect(unavailable.recentContributionCount).toBeNull();

    expect(classifyActivity(zero).tier).toBe("quiet");
    expect(classifyActivity(unavailable).tier).toBe("unavailable");
  });

  it("rejects unavailable profiles that carry fake numeric values", () => {
    const invalid = {
      ...DEMO_FIXTURE_MAP.unavailable,
      recentContributionCount: 0,
    };
    expect(ActivityProfileSchema.safeParse(invalid).success).toBe(false);
  });

  it("rejects available profiles where longest streak is less than current streak", () => {
    const invalid = {
      ...DEMO_FIXTURE_MAP["long-streak"],
      currentStreakDays: 30,
      longestStreakDays: 10,
    };
    expect(ActivityProfileSchema.safeParse(invalid).success).toBe(false);
  });

  it("supports configurable thresholds", () => {
    const med = DEMO_FIXTURE_MAP["medium-activity"]; // 24 contributions, 5 streak
    expect(classifyActivity(med, DEFAULT_ACTIVITY_THRESHOLDS).tier).toBe("medium");

    const custom = {
      zeroMax: 0,
      lowMax: 30,
      mediumMax: 60,
      longStreakMinDays: 4,
    };
    const result = classifyActivity(med, custom);
    expect(result.tier).toBe("low");
    expect(result.hasLongStreak).toBe(true);
  });
});
