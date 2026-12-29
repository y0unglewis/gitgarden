import { z } from "zod";

export const GitHubDailyContributionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  count: z.number().int().min(0).max(100_000),
});
export type GitHubDailyContribution = z.infer<typeof GitHubDailyContributionSchema>;

const HttpsAvatarUrlSchema = z
  .string()
  .url()
  .refine((url) => url.startsWith("https://"), "Avatar URL must use HTTPS");

export const NormalizedGitHubProfileSchema = z.object({
  username: z.string().min(1).max(39),
  displayName: z.string().nullable(),
  avatarUrl: HttpsAvatarUrlSchema.nullable(),
  totalContributions: z.number().int().min(0),
  recentContributionCount: z.number().int().min(0),
  currentStreakDays: z.number().int().min(0),
  longestStreakDays: z.number().int().min(0),
  recentDailyContributions: z.array(GitHubDailyContributionSchema).max(14),
  periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isEmptyHistory: z.boolean(),
  fetchedAt: z.iso.datetime(),
  stale: z.boolean(),
  staleReason: z.string().optional(),
  source: z.literal("github-graphql"),
});
export type NormalizedGitHubProfile = z.infer<typeof NormalizedGitHubProfileSchema>;

export const GitHubApiErrorStatusSchema = z.enum([
  "invalid_username",
  "not_found",
  "rate_limited",
  "upstream_error",
  "config_unavailable",
]);
export type GitHubApiErrorStatus = z.infer<typeof GitHubApiErrorStatusSchema>;

export const GitHubApiCacheMetaSchema = z.object({
  hit: z.boolean(),
  stale: z.boolean(),
  fetchedAt: z.iso.datetime(),
  maxAgeSeconds: z.number().int().min(0),
});
export type GitHubApiCacheMeta = z.infer<typeof GitHubApiCacheMetaSchema>;

export const GitHubApiSuccessResponseSchema = z.object({
  status: z.literal("ok"),
  profile: NormalizedGitHubProfileSchema,
  cache: GitHubApiCacheMetaSchema,
});
export type GitHubApiSuccessResponse = z.infer<typeof GitHubApiSuccessResponseSchema>;

export const GitHubApiErrorResponseSchema = z.object({
  status: GitHubApiErrorStatusSchema,
  error: z.string().min(1),
  retryAfterSeconds: z.number().int().min(0).optional(),
  timestamp: z.iso.datetime(),
});
export type GitHubApiErrorResponse = z.infer<typeof GitHubApiErrorResponseSchema>;

export const GitHubApiResponseSchema = z.discriminatedUnion("status", [
  GitHubApiSuccessResponseSchema,
  GitHubApiErrorResponseSchema,
]);
export type GitHubApiResponse = z.infer<typeof GitHubApiResponseSchema>;
