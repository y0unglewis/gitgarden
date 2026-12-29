import type {
  GitHubApiErrorResponse,
  GitHubApiSuccessResponse,
} from "../../domain/github/types";
import { validateGitHubUsername } from "../../domain/github/username";
import {
  CACHE_STALE_RETENTION_SECONDS,
  CACHE_TTL_NOT_FOUND_SECONDS,
  CACHE_TTL_SUCCESS_SECONDS,
  buildGitHubCacheKey,
  type GitHubCacheStore,
} from "./cache";
import {
  fetchGitHubContributions,
  type ProviderFetchResult,
} from "./provider";
import { InFlightCoalescer, IsolateRateGuard } from "./rate-guard";

export interface GitHubHandlerOptions {
  token?: string;
  cache?: GitHubCacheStore;
  rateGuard?: IsolateRateGuard;
  coalescer?: InFlightCoalescer<ProviderFetchResult>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
  waitUntil?: (promise: Promise<unknown>) => void;
  /** Optional token resolver per username for local test servers only */
  resolveToken?: (normalizedUsername: string) => string | undefined;
}

function buildJsonResponse(
  body: GitHubApiSuccessResponse | GitHubApiErrorResponse,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function extractClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim().length > 0) return cfIp.trim().slice(0, 64);
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded && forwarded.trim().length > 0) {
    return forwarded.split(",")[0]!.trim().slice(0, 64);
  }
  return "local";
}

function runInBackground(
  promise: Promise<unknown>,
  waitUntil?: (p: Promise<unknown>) => void,
): void {
  if (waitUntil) {
    waitUntil(promise);
  } else {
    void promise.catch(() => {});
  }
}

/**
 * Shared Cloudflare Pages Functions-compatible handler for:
 * GET /api/github/contributions?username=<login>
 */
export async function handleGitHubContributionsRequest(
  request: Request,
  options: GitHubHandlerOptions = {},
): Promise<Response> {
  const nowFn = options.now ?? (() => new Date());
  const nowDate = nowFn();
  const nowMs = nowDate.getTime();
  const nowIso = nowDate.toISOString();

  if (request.method !== "GET") {
    return buildJsonResponse(
      {
        status: "invalid_username",
        error: "Method not allowed. Use GET.",
        timestamp: nowIso,
      },
      405,
      {
        Allow: "GET",
        "Cache-Control": "no-store",
      },
    );
  }

  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return buildJsonResponse(
      {
        status: "invalid_username",
        error: "Invalid request URL.",
        timestamp: nowIso,
      },
      400,
      { "Cache-Control": "no-store" },
    );
  }

  const usernameCheck = validateGitHubUsername(url.searchParams.get("username"));
  if (!usernameCheck.valid) {
    return buildJsonResponse(
      {
        status: "invalid_username",
        error: usernameCheck.reason,
        timestamp: nowIso,
      },
      400,
      { "Cache-Control": "no-store" },
    );
  }

  const { trimmed, normalized } = usernameCheck;
  const cache = options.cache;
  const cacheKey = buildGitHubCacheKey(url.origin, normalized);
  const cachedEntry = cache ? await cache.get(cacheKey) : null;

  // Serve fresh cache hits immediately without spending upstream budget or rate-limit quota
  if (cachedEntry && nowMs < cachedEntry.freshUntilMs) {
    const remainingSec = Math.max(1, Math.ceil((cachedEntry.freshUntilMs - nowMs) / 1000));
    if (cachedEntry.kind === "ok") {
      return buildJsonResponse(
        {
          status: "ok",
          profile: { ...cachedEntry.profile, stale: false, staleReason: undefined },
          cache: {
            hit: true,
            stale: false,
            fetchedAt: cachedEntry.fetchedAt,
            maxAgeSeconds: remainingSec,
          },
        },
        200,
        {
          "Cache-Control": `public, max-age=${Math.min(300, remainingSec)}, s-maxage=${remainingSec}`,
          "X-GitHem-Cache": "HIT",
        },
      );
    }

    return buildJsonResponse(
      {
        status: "not_found",
        error: "That GitHub user could not be found.",
        timestamp: cachedEntry.fetchedAt,
      },
      404,
      {
        "Cache-Control": `public, max-age=${Math.min(60, remainingSec)}, s-maxage=${remainingSec}`,
        "X-GitHem-Cache": "HIT",
      },
    );
  }

  // Enforce per-isolate best-effort burst guard only for upstream cache misses
  if (options.rateGuard) {
    const ip = extractClientIp(request);
    const guard = options.rateGuard.allow(ip);
    if (!guard.allowed) {
      if (cachedEntry?.kind === "ok") {
        return buildJsonResponse(
          {
            status: "ok",
            profile: {
              ...cachedEntry.profile,
              stale: true,
              staleReason: "rate_limited",
            },
            cache: {
              hit: true,
              stale: true,
              fetchedAt: cachedEntry.fetchedAt,
              maxAgeSeconds: 0,
            },
          },
          200,
          {
            "Cache-Control": "no-store",
            "X-GitHem-Cache": "STALE",
          },
        );
      }

      return buildJsonResponse(
        {
          status: "rate_limited",
          error: "Too many fresh lookups right now. Please wait a moment and try again.",
          retryAfterSeconds: guard.retryAfterSeconds,
          timestamp: nowIso,
        },
        429,
        {
          "Cache-Control": "no-store",
          "Retry-After": String(guard.retryAfterSeconds),
        },
      );
    }
  }

  const effectiveToken = options.resolveToken
    ? options.resolveToken(normalized)
    : options.token;

  const runFetch = () =>
    fetchGitHubContributions(trimmed, {
      token: effectiveToken,
      fetchImpl: options.fetchImpl,
      timeoutMs: options.timeoutMs,
      now: nowFn,
    });

  const result = options.coalescer
    ? await options.coalescer.run(normalized, runFetch)
    : await runFetch();

  if (result.ok) {
    if (cache) {
      runInBackground(
        cache.put(
          cacheKey,
          {
            kind: "ok",
            profile: result.profile,
            fetchedAt: result.fetchedAt,
            freshUntilMs: nowMs + CACHE_TTL_SUCCESS_SECONDS * 1000,
          },
          CACHE_STALE_RETENTION_SECONDS,
        ),
        options.waitUntil,
      );
    }

    return buildJsonResponse(
      {
        status: "ok",
        profile: result.profile,
        cache: {
          hit: false,
          stale: false,
          fetchedAt: result.fetchedAt,
          maxAgeSeconds: CACHE_TTL_SUCCESS_SECONDS,
        },
      },
      200,
      {
        "Cache-Control": `public, max-age=300, s-maxage=${CACHE_TTL_SUCCESS_SECONDS}`,
        "X-GitHem-Cache": "MISS",
      },
    );
  }

  if (result.status === "not_found") {
    if (cache) {
      runInBackground(
        cache.put(
          cacheKey,
          {
            kind: "not_found",
            fetchedAt: nowIso,
            freshUntilMs: nowMs + CACHE_TTL_NOT_FOUND_SECONDS * 1000,
          },
          CACHE_TTL_NOT_FOUND_SECONDS,
        ),
        options.waitUntil,
      );
    }

    return buildJsonResponse(
      {
        status: "not_found",
        error: result.message,
        timestamp: nowIso,
      },
      404,
      {
        "Cache-Control": `public, max-age=60, s-maxage=${CACHE_TTL_NOT_FOUND_SECONDS}`,
        "X-GitHem-Cache": "MISS",
      },
    );
  }

  // On transient upstream failures or rate limiting, reuse recent cached data if available (marked stale)
  if (
    cachedEntry?.kind === "ok" &&
    (result.status === "rate_limited" || result.status === "upstream_error")
  ) {
    return buildJsonResponse(
      {
        status: "ok",
        profile: {
          ...cachedEntry.profile,
          stale: true,
          staleReason: result.status,
        },
        cache: {
          hit: true,
          stale: true,
          fetchedAt: cachedEntry.fetchedAt,
          maxAgeSeconds: 0,
        },
      },
      200,
      {
        "Cache-Control": "no-store",
        "X-GitHem-Cache": "STALE",
      },
    );
  }

  const errorHeaders: Record<string, string> = {
    "Cache-Control": "no-store",
  };
  if (result.retryAfterSeconds !== undefined) {
    errorHeaders["Retry-After"] = String(result.retryAfterSeconds);
  }

  return buildJsonResponse(
    {
      status: result.status,
      error: result.message,
      retryAfterSeconds: result.retryAfterSeconds,
      timestamp: nowIso,
    },
    result.httpStatus,
    errorHeaders,
  );
}
