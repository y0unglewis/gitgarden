import { z } from "zod";

export const DailyContributionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  count: z.number().int().min(0),
});
export type DailyContribution = z.infer<typeof DailyContributionSchema>;

export const ActivityAvailabilitySchema = z.enum(["available", "unavailable"]);
export type ActivityAvailability = z.infer<typeof ActivityAvailabilitySchema>;

export const ActivitySourceSchema = z.enum(["demo-fixture", "github-live"]);
export type ActivitySource = z.infer<typeof ActivitySourceSchema>;

/**
 * Validated, normalized activity profile.
 * Note: Tracks contribution counts (not commit counts).
 */
export const ActivityProfileSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    shortLabel: z.string().min(1),
    username: z.string().min(1).max(39),
    displayName: z.string().nullable().optional(),
    avatarUrl: z.string().url().nullable().optional(),
    recentContributionCount: z.number().int().min(0).nullable(),
    totalPeriodContributions: z.number().int().min(0).optional(),
    periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    currentStreakDays: z.number().int().min(0).nullable(),
    longestStreakDays: z.number().int().min(0).nullable(),
    recentDailyContributions: z.array(DailyContributionSchema).max(371),
    availability: ActivityAvailabilitySchema,
    source: ActivitySourceSchema,
    isDemoData: z.boolean(),
    stale: z.boolean().optional(),
    referenceTimestamp: z.iso.datetime(),
    description: z.string().min(1),
  })
  .superRefine((data, ctx) => {
    if (data.source === "demo-fixture" && data.isDemoData !== true) {
      ctx.addIssue({
        code: "custom",
        message: "Demo fixture profiles must set isDemoData to true",
      });
    }
    if (data.source === "github-live" && data.isDemoData !== false) {
      ctx.addIssue({
        code: "custom",
        message: "Live GitHub profiles must set isDemoData to false",
      });
    }

    if (data.availability === "unavailable") {
      if (
        data.recentContributionCount !== null ||
        data.currentStreakDays !== null ||
        data.longestStreakDays !== null
      ) {
        ctx.addIssue({
          code: "custom",
          message: "Unavailable activity profiles must have null contribution and streak values",
        });
      }
      if (data.recentDailyContributions.length > 0) {
        ctx.addIssue({
          code: "custom",
          message: "Unavailable activity profiles must have empty daily contribution records",
        });
      }
      return;
    }

    if (
      data.recentContributionCount === null ||
      data.currentStreakDays === null ||
      data.longestStreakDays === null
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Available activity profiles must supply non-null contribution and streak values",
      });
      return;
    }

    if (data.longestStreakDays < data.currentStreakDays) {
      ctx.addIssue({
        code: "custom",
        message: "longestStreakDays cannot be less than currentStreakDays",
      });
    }
  });

export type ActivityProfile = z.infer<typeof ActivityProfileSchema>;

export const ActivityThresholdsSchema = z.object({
  zeroMax: z.number().int().min(0),
  lowMax: z.number().int().min(1),
  mediumMax: z.number().int().min(2),
  longStreakMinDays: z.number().int().min(1),
});
export type ActivityThresholds = z.infer<typeof ActivityThresholdsSchema>;
