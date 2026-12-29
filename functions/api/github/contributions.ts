import { createCloudflareCacheStore, type GitHubCacheStore } from "../../../src/server/github/cache";
import { handleGitHubContributionsRequest } from "../../../src/server/github/handler";
import type { ProviderFetchResult } from "../../../src/server/github/provider";
import { InFlightCoalescer, IsolateRateGuard } from "../../../src/server/github/rate-guard";
import type { PagesEventContext } from "../../types";

/**
 * Per-isolate best-effort burst limiter and in-flight coalescer.
 * Note: Not globally synchronized across Cloudflare edge datacenters.
 */
const isolateRateGuard = new IsolateRateGuard(20, 60_000, 500);
const isolateCoalescer = new InFlightCoalescer<ProviderFetchResult>();

function resolveCloudflareCache(): GitHubCacheStore | undefined {
  const globalCaches = globalThis as unknown as {
    caches?: {
      default?: {
        match(request: Request): Promise<Response | undefined>;
        put(request: Request, response: Response): Promise<void>;
      };
    };
  };
  if (globalCaches.caches?.default) {
    return createCloudflareCacheStore(globalCaches.caches.default);
  }
  return undefined;
}

export const onRequestGet = async (context: PagesEventContext): Promise<Response> => {
  return handleGitHubContributionsRequest(context.request, {
    token: context.env.GITHUB_TOKEN,
    cache: resolveCloudflareCache(),
    rateGuard: isolateRateGuard,
    coalescer: isolateCoalescer,
    waitUntil: (promise) => context.waitUntil(promise),
  });
};

export const onRequest = async (context: PagesEventContext): Promise<Response> => {
  if (context.request.method === "GET") {
    return onRequestGet(context);
  }
  return handleGitHubContributionsRequest(context.request);
};
