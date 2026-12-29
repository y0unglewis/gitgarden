import {
  GitHubGraphQLPayloadSchema,
  normalizeGitHubCalendarResponse,
} from "../../domain/github/normalize";
import type { GitHubApiErrorStatus, NormalizedGitHubProfile } from "../../domain/github/types";

export const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
export const DEFAULT_UPSTREAM_TIMEOUT_MS = 8_000;

export const GITHUB_CONTRIBUTIONS_QUERY = `
query GitHemContributions($login: String!) {
  user(login: $login) {
    login
    name
    avatarUrl(size: 96)
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
          }
        }
      }
    }
  }
  rateLimit {
    remaining
    resetAt
  }
}
`.trim();

export type ProviderFetchResult =
  | {
      ok: true;
      profile: NormalizedGitHubProfile;
      fetchedAt: string;
    }
  | {
      ok: false;
      status: Exclude<GitHubApiErrorStatus, "invalid_username">;
      httpStatus: number;
      message: string;
      retryAfterSeconds?: number;
    };

export interface FetchGitHubOptions {
  token?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) return undefined;
  const trimmed = headerValue.trim();
  const numeric = Number.parseInt(trimmed, 10);
  if (/^\d+$/.test(trimmed) && Number.isFinite(numeric) && numeric >= 0) {
    return Math.min(numeric, 86_400);
  }
  const asDate = Date.parse(trimmed);
  if (!Number.isNaN(asDate)) {
    return Math.max(0, Math.min(86_400, Math.ceil((asDate - Date.now()) / 1000)));
  }
  return undefined;
}

function isAbortOrTimeoutError(err: unknown): boolean {
  return err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError");
}

function createTimeoutError(): Error {
  const err = new Error("Upstream request timed out");
  err.name = "TimeoutError";
  return err;
}

function cancelResponseBody(response: Response): void {
  try {
    const body = response.body;
    if (body && typeof body.cancel === "function") {
      void Promise.resolve(body.cancel()).catch(() => {});
    }
  } catch {
    // Ignore body cancellation errors
  }
}

/**
 * Fetches public GitHub contribution calendar data from the fixed trusted
 * GitHub GraphQL endpoint using a server-side least-privilege bearer token.
 * Enforces a single shared timeout covering both the network fetch and
 * response body consumption. Never returns raw upstream errors or credential values.
 */
export async function fetchGitHubContributions(
  username: string,
  options: FetchGitHubOptions = {},
): Promise<ProviderFetchResult> {
  const token = options.token?.trim();
  if (!token) {
    return {
      ok: false,
      status: "config_unavailable",
      httpStatus: 503,
      message: "Live GitHub lookups are not configured on this server yet.",
    };
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_UPSTREAM_TIMEOUT_MS;
  const nowFn = options.now ?? (() => new Date());

  const controller = new AbortController();
  let timedOut = false;
  let onAbort: (() => void) | null = null;

  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => {
      reject(createTimeoutError());
    };
    controller.signal.addEventListener("abort", onAbort, { once: true });
  });
  // Prevent unhandled rejections if the request completes before abort fires
  abortPromise.catch(() => {});

  const timerId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let rawJson: unknown;
  try {
    let response: Response;
    try {
      const fetchPromise = fetchImpl(GITHUB_GRAPHQL_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
          "User-Agent": "GitHem/2.0",
        },
        body: JSON.stringify({
          query: GITHUB_CONTRIBUTIONS_QUERY,
          variables: { login: username },
        }),
        signal: controller.signal,
      });
      // Prevent unhandled rejection if abortPromise wins the race
      fetchPromise.catch(() => {});
      response = await Promise.race([fetchPromise, abortPromise]);
    } catch (err) {
      const isAbort = timedOut || controller.signal.aborted || isAbortOrTimeoutError(err);
      return {
        ok: false,
        status: "upstream_error",
        httpStatus: isAbort ? 504 : 502,
        message: isAbort
          ? "GitHub took too long to respond. Please try again in a moment."
          : "Unable to reach GitHub right now. Please try again shortly.",
      };
    }

    if (response.status === 429) {
      cancelResponseBody(response);
      return {
        ok: false,
        status: "rate_limited",
        httpStatus: 429,
        message: "GitHub API rate limit reached. Please wait a bit and try again.",
        retryAfterSeconds: parseRetryAfterSeconds(response.headers.get("retry-after")),
      };
    }

    if (response.status === 403) {
      const remaining = response.headers.get("x-ratelimit-remaining");
      const retryAfter = parseRetryAfterSeconds(response.headers.get("retry-after"));
      const hasRetryAfter = response.headers.has("retry-after");
      cancelResponseBody(response);
      if (remaining === "0" || hasRetryAfter) {
        return {
          ok: false,
          status: "rate_limited",
          httpStatus: 429,
          message: "GitHub API rate limit reached. Please wait a bit and try again.",
          retryAfterSeconds: retryAfter,
        };
      }
      return {
        ok: false,
        status: "config_unavailable",
        httpStatus: 503,
        message: "Server GitHub access is temporarily unavailable.",
      };
    }

    if (response.status === 401) {
      cancelResponseBody(response);
      return {
        ok: false,
        status: "config_unavailable",
        httpStatus: 503,
        message: "Server GitHub access is temporarily unavailable.",
      };
    }

    if (!response.ok) {
      cancelResponseBody(response);
      return {
        ok: false,
        status: "upstream_error",
        httpStatus: 502,
        message: "GitHub returned an unexpected response. Please try again shortly.",
      };
    }

    try {
      const jsonPromise = response.json();
      // Prevent unhandled rejection if abortPromise wins the race
      jsonPromise.catch(() => {});
      rawJson = await Promise.race([jsonPromise, abortPromise]);
    } catch (err) {
      const isAbort = timedOut || controller.signal.aborted || isAbortOrTimeoutError(err);
      if (isAbort) {
        cancelResponseBody(response);
        return {
          ok: false,
          status: "upstream_error",
          httpStatus: 504,
          message: "GitHub took too long to respond. Please try again in a moment.",
        };
      }
      return {
        ok: false,
        status: "upstream_error",
        httpStatus: 502,
        message: "Received malformed data from GitHub.",
      };
    }
  } finally {
    clearTimeout(timerId);
    if (onAbort) {
      controller.signal.removeEventListener("abort", onAbort);
    }
  }

  const parsed = GitHubGraphQLPayloadSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ok: false,
      status: "upstream_error",
      httpStatus: 502,
      message: "Received unexpected contribution data format from GitHub.",
    };
  }

  const payload = parsed.data;
  if (payload.errors && payload.errors.length > 0) {
    const hasNotFound = payload.errors.some((e) => e.type === "NOT_FOUND");
    if (hasNotFound) {
      return {
        ok: false,
        status: "not_found",
        httpStatus: 404,
        message: "That GitHub user could not be found.",
      };
    }
    const hasRateLimit = payload.errors.some((e) => e.type === "RATE_LIMITED");
    if (hasRateLimit) {
      return {
        ok: false,
        status: "rate_limited",
        httpStatus: 429,
        message: "GitHub API rate limit reached. Please wait a bit and try again.",
      };
    }
    if (!payload.data?.user) {
      return {
        ok: false,
        status: "upstream_error",
        httpStatus: 502,
        message: "GitHub could not fulfill the contribution request.",
      };
    }
  }

  if (!payload.data?.user) {
    return {
      ok: false,
      status: "not_found",
      httpStatus: 404,
      message: "That GitHub user could not be found.",
    };
  }

  const fetchedAt = nowFn().toISOString();
  try {
    const profile = normalizeGitHubCalendarResponse(payload.data.user, fetchedAt);
    return { ok: true, profile, fetchedAt };
  } catch {
    return {
      ok: false,
      status: "upstream_error",
      httpStatus: 502,
      message: "Could not normalize contribution data from GitHub.",
    };
  }
}
