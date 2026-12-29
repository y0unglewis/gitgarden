import { describe, expect, it, vi } from "vitest";
import { MemoryGitHubCache } from "../../src/server/github/cache";
import { handleGitHubContributionsRequest } from "../../src/server/github/handler";
import { InFlightCoalescer, IsolateRateGuard } from "../../src/server/github/rate-guard";
import type { ProviderFetchResult } from "../../src/server/github/provider";

const SECRET_TOKEN = "ghp_SUPER_SECRET_TEST_TOKEN_987654321";

function okGraphQLResponse(login: string, count = 2) {
  const days = Array.from({ length: 14 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 3, 27 + i)).toISOString().slice(0, 10),
    contributionCount: count,
  }));
  const weeks = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push({ contributionDays: days.slice(i, i + 7) });
  }
  return new Response(
    JSON.stringify({
      data: {
        user: {
          login,
          name: `${login} Display`,
          avatarUrl: "https://avatars.githubusercontent.com/u/123?v=4",
          contributionsCollection: {
            contributionCalendar: {
              totalContributions: count * 14,
              weeks,
            },
          },
        },
        rateLimit: { remaining: 4999, resetAt: "2026-05-10T13:00:00Z" },
      },
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("GitHub contributions API handler (Pages Functions-compatible)", () => {
  it("returns normalized profile on success and serves case-normalized cache hits", async () => {
    let clockMs = Date.parse("2026-05-10T12:00:00Z");
    const fetchMock = vi.fn(async () => okGraphQLResponse("OctoCat", 3));
    const cache = new MemoryGitHubCache(100, () => clockMs);

    const res1 = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=OctoCat"),
      {
        token: SECRET_TOKEN,
        fetchImpl: fetchMock as unknown as typeof fetch,
        cache,
        now: () => new Date(clockMs),
      },
    );

    expect(res1.status).toBe(200);
    expect(res1.headers.get("X-GitHem-Cache")).toBe("MISS");
    const text1 = await res1.text();
    expect(text1).not.toContain(SECRET_TOKEN);
    const body1 = JSON.parse(text1);
    expect(body1.status).toBe("ok");
    expect(body1.profile.username).toBe("OctoCat");
    expect(body1.profile.recentContributionCount).toBe(42);
    expect(body1.cache.hit).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Case-insensitive cache hit
    clockMs += 5 * 60 * 1000;
    const res2 = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=octocat"),
      {
        token: SECRET_TOKEN,
        fetchImpl: fetchMock as unknown as typeof fetch,
        cache,
        now: () => new Date(clockMs),
      },
    );
    expect(res2.status).toBe(200);
    expect(res2.headers.get("X-GitHem-Cache")).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid usernames with 400 without calling upstream", async () => {
    const fetchMock = vi.fn();
    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=bad--name"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(res.status).toBe(400);
    expect((await res.json()).status).toBe("invalid_username");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-GET requests with 405", async () => {
    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=octocat", {
        method: "POST",
      }),
      { token: SECRET_TOKEN },
    );
    expect(res.status).toBe(405);
  });

  it("handles missing server credential safely with 503 and never leaks details", async () => {
    const fetchMock = vi.fn();
    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=octocat"),
      { token: "   ", fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(res.status).toBe(503);
    expect((await res.json()).status).toBe("config_unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles unknown users (404) with short negative cache", async () => {
    let clockMs = Date.parse("2026-05-10T12:00:00Z");
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ data: { user: null } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    const cache = new MemoryGitHubCache(100, () => clockMs);

    const res1 = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=missing-user"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, cache, now: () => new Date(clockMs) },
    );
    expect(res1.status).toBe(404);
    expect((await res1.json()).status).toBe("not_found");
    expect(res1.headers.get("X-GitHem-Cache")).toBe("MISS");

    clockMs += 60_000;
    const res2 = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=MISSING-USER"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, cache, now: () => new Date(clockMs) },
    );
    expect(res2.status).toBe(404);
    expect(res2.headers.get("X-GitHem-Cache")).toBe("HIT");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("handles empty contribution calendar as 200 OK with isEmptyHistory=true", async () => {
    const fetchMock = vi.fn(async () => okGraphQLResponse("empty-dev", 0));
    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=empty-dev"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch },
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.profile.totalContributions).toBe(0);
    expect(body.profile.isEmptyHistory).toBe(true);
  });

  it("handles malformed upstream JSON, timeouts, HTTP 429, and GraphQL errors on HTTP 200", async () => {
    const malformed = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=malf"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(async () => new Response("{not-json", { status: 200 })) as unknown as typeof fetch,
      },
    );
    expect(malformed.status).toBe(502);
    expect(await malformed.text()).not.toContain(SECRET_TOKEN);

    const timeout = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=slow"),
      {
        token: SECRET_TOKEN,
        timeoutMs: 25,
        fetchImpl: vi.fn((_url, init) => {
          return new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("aborted");
              err.name = "AbortError";
              reject(err);
            });
          });
        }) as unknown as typeof fetch,
      },
    );
    expect(timeout.status).toBe(504);

    const rateLimited = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=rl"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(
          async () => new Response("limit", { status: 429, headers: { "Retry-After": "45" } }),
        ) as unknown as typeof fetch,
      },
    );
    expect(rateLimited.status).toBe(429);
    const rlBody = await rateLimited.json();
    expect(rlBody.status).toBe("rate_limited");
    expect(rlBody.retryAfterSeconds).toBe(45);

    const gqlNotFound = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=gql-nf"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(
          async () =>
            new Response(
              JSON.stringify({ data: { user: null }, errors: [{ type: "NOT_FOUND", message: "missing" }] }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
        ) as unknown as typeof fetch,
      },
    );
    expect(gqlNotFound.status).toBe(404);

    const gqlRateLimited = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=gql-rl"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(
          async () =>
            new Response(
              JSON.stringify({ errors: [{ type: "RATE_LIMITED", message: "limit" }] }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
        ) as unknown as typeof fetch,
      },
    );
    expect(gqlRateLimited.status).toBe(429);

    const authFail = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=auth-fail"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(async () => new Response(`bad token ${SECRET_TOKEN}`, { status: 401 })) as unknown as typeof fetch,
      },
    );
    expect(authFail.status).toBe(503);
    expect(await authFail.text()).not.toContain(SECRET_TOKEN);
  });

  it("reuses expired cache as stale fallback when upstream fails after TTL", async () => {
    let clockMs = Date.parse("2026-05-10T12:00:00Z");
    let failUpstream = false;
    const fetchMock = vi.fn(async () =>
      failUpstream
        ? new Response("upstream down", { status: 502 })
        : okGraphQLResponse("stale-user", 2),
    );
    const cache = new MemoryGitHubCache(100, () => clockMs);

    const fresh = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=stale-user"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, cache, now: () => new Date(clockMs) },
    );
    expect(fresh.status).toBe(200);
    expect(fresh.headers.get("X-GitHem-Cache")).toBe("MISS");

    // Advance past 30-min fresh TTL but inside 24h stale retention
    clockMs += 31 * 60 * 1000;
    failUpstream = true;
    const stale = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=stale-user"),
      { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, cache, now: () => new Date(clockMs) },
    );
    expect(stale.status).toBe(200);
    expect(stale.headers.get("X-GitHem-Cache")).toBe("STALE");
    const staleBody = await stale.json();
    expect(staleBody.profile.stale).toBe(true);
    expect(staleBody.cache.stale).toBe(true);
  });

  it("throttles burst cache misses per isolate and coalesces concurrent identical lookups", async () => {
    const rateGuard = new IsolateRateGuard(2, 60_000, 100);
    const coalescer = new InFlightCoalescer<ProviderFetchResult>();
    const fetchMock = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return okGraphQLResponse("burst-user", 1);
    });

    const req = () => new Request("https://githem.pages.dev/api/github/contributions?username=burst-user", {
      headers: { "cf-connecting-ip": "203.0.113.1" },
    });

    // Concurrent identical requests coalesce into a single upstream fetch
    const [a, b] = await Promise.all([
      handleGitHubContributionsRequest(req(), { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, coalescer, rateGuard }),
      handleGitHubContributionsRequest(req(), { token: SECRET_TOKEN, fetchImpl: fetchMock as unknown as typeof fetch, coalescer, rateGuard }),
    ]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 3rd request from same IP without cache hits isolate rate limit
    const c = await handleGitHubContributionsRequest(req(), {
      token: SECRET_TOKEN,
      fetchImpl: fetchMock as unknown as typeof fetch,
      coalescer,
      rateGuard,
    });
    expect(c.status).toBe(429);
  });

  it("times out stalled response bodies and cancels the unconsumed stream", async () => {
    const cancelSpy = vi.fn(async () => {});
    const fetchMock = vi.fn(async () => ({
      status: 200,
      ok: true,
      headers: new Headers({ "Content-Type": "application/json" }),
      body: { cancel: cancelSpy },
      json: () => new Promise<unknown>(() => {}),
    }));

    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=stalled-body"),
      {
        token: SECRET_TOKEN,
        timeoutMs: 30,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(res.status).toBe(504);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const text = await res.text();
    expect(text).not.toContain(SECRET_TOKEN);
    const body = JSON.parse(text);
    expect(body.status).toBe("upstream_error");
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it("enforces one shared timeout across fetch and response body consumption", async () => {
    const cancelSpy = vi.fn(async () => {});
    const fetchMock = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return {
        status: 200,
        ok: true,
        headers: new Headers({ "Content-Type": "application/json" }),
        body: { cancel: cancelSpy },
        json: async () => {
          await new Promise((r) => setTimeout(r, 40));
          return { data: { user: null } };
        },
      };
    });

    const res = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=combined-slow"),
      {
        token: SECRET_TOKEN,
        timeoutMs: 45,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(res.status).toBe(504);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect((await res.json()).status).toBe("upstream_error");
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it("falls back to stale cache when response body consumption times out", async () => {
    let clockMs = Date.parse("2026-05-10T12:00:00Z");
    let stallBody = false;
    const cancelSpy = vi.fn(async () => {});
    const fetchMock = vi.fn(async () => {
      if (!stallBody) return okGraphQLResponse("stale-body-user", 2);
      return {
        status: 200,
        ok: true,
        headers: new Headers({ "Content-Type": "application/json" }),
        body: { cancel: cancelSpy },
        json: () => new Promise<unknown>(() => {}),
      };
    });
    const cache = new MemoryGitHubCache(100, () => clockMs);

    const fresh = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=stale-body-user"),
      {
        token: SECRET_TOKEN,
        fetchImpl: fetchMock as unknown as typeof fetch,
        cache,
        now: () => new Date(clockMs),
      },
    );
    expect(fresh.status).toBe(200);
    expect(fresh.headers.get("X-GitHem-Cache")).toBe("MISS");

    clockMs += 31 * 60 * 1000;
    stallBody = true;
    const stale = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=stale-body-user"),
      {
        token: SECRET_TOKEN,
        timeoutMs: 25,
        fetchImpl: fetchMock as unknown as typeof fetch,
        cache,
        now: () => new Date(clockMs),
      },
    );
    expect(stale.status).toBe(200);
    expect(stale.headers.get("X-GitHem-Cache")).toBe("STALE");
    const staleBody = await stale.json();
    expect(staleBody.profile.stale).toBe(true);
    expect(staleBody.cache.stale).toBe(true);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it("never leaks SECRET_TOKEN across network, parse, or HTTP 500 error paths", async () => {
    const networkErr = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=net-leak"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(async () => {
          throw new Error(`socket error Bearer ${SECRET_TOKEN}`);
        }) as unknown as typeof fetch,
      },
    );
    expect(networkErr.status).toBe(502);
    expect(await networkErr.text()).not.toContain(SECRET_TOKEN);

    const parseErr = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=parse-leak"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(async () => ({
          status: 200,
          ok: true,
          headers: new Headers({ "Content-Type": "application/json" }),
          body: null,
          json: async () => {
            throw new Error(`parse failed ${SECRET_TOKEN}`);
          },
        })) as unknown as typeof fetch,
      },
    );
    expect(parseErr.status).toBe(502);
    expect(await parseErr.text()).not.toContain(SECRET_TOKEN);

    const serverErr = await handleGitHubContributionsRequest(
      new Request("https://githem.pages.dev/api/github/contributions?username=http-500-leak"),
      {
        token: SECRET_TOKEN,
        fetchImpl: vi.fn(async () => new Response(`internal error ${SECRET_TOKEN}`, { status: 500 })) as unknown as typeof fetch,
      },
    );
    expect(serverErr.status).toBe(502);
    expect(await serverErr.text()).not.toContain(SECRET_TOKEN);
  });
});
