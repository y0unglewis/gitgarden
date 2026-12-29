import type { NormalizedGitHubProfile } from "../../domain/github/types";

export const CACHE_TTL_SUCCESS_SECONDS = 1800; // 30 minutes fresh cache
export const CACHE_TTL_NOT_FOUND_SECONDS = 300; // 5 minutes negative cache
export const CACHE_STALE_RETENTION_SECONDS = 86_400; // 24 hours stale fallback retention

export type CachedGitHubEntry =
  | {
      kind: "ok";
      profile: NormalizedGitHubProfile;
      fetchedAt: string;
      freshUntilMs: number;
    }
  | {
      kind: "not_found";
      fetchedAt: string;
      freshUntilMs: number;
    };

export interface GitHubCacheStore {
  get(key: string): Promise<CachedGitHubEntry | null>;
  put(key: string, entry: CachedGitHubEntry, ttlSeconds: number): Promise<void>;
}

/**
 * Generates a normalized, case-insensitive cache key scoped to GitHem's v1 API schema.
 */
export function buildGitHubCacheKey(origin: string, normalizedUsername: string): string {
  const safeOrigin = origin.replace(/\/+$/, "");
  return `${safeOrigin}/__cache/api/github/contributions/v1/${encodeURIComponent(
    normalizedUsername.trim().toLowerCase(),
  )}`;
}

/**
 * Bounded in-memory cache store suitable for unit tests and local static-server testing.
 * Not shared across distributed Cloudflare edge nodes.
 */
export class MemoryGitHubCache implements GitHubCacheStore {
  private readonly store = new Map<string, { entry: CachedGitHubEntry; expiresAtMs: number }>();

  constructor(
    private readonly maxEntries = 500,
    private readonly now: () => number = () => Date.now(),
  ) {}

  async get(key: string): Promise<CachedGitHubEntry | null> {
    const record = this.store.get(key);
    if (!record) return null;
    if (this.now() >= record.expiresAtMs) {
      this.store.delete(key);
      return null;
    }
    // Touch key for simple LRU eviction order
    this.store.delete(key);
    this.store.set(key, record);
    return record.entry;
  }

  async put(key: string, entry: CachedGitHubEntry, ttlSeconds: number): Promise<void> {
    if (ttlSeconds <= 0) return;
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      entry,
      expiresAtMs: this.now() + ttlSeconds * 1000,
    });
  }
}

interface CloudflareCacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

/**
 * Adapter around Cloudflare's datacenter-local `caches.default` Cache API.
 * Note: Cache API entries are scoped per Cloudflare edge datacenter, not globally synchronized.
 */
export function createCloudflareCacheStore(cfCache: CloudflareCacheLike): GitHubCacheStore {
  return {
    async get(key: string): Promise<CachedGitHubEntry | null> {
      try {
        const res = await cfCache.match(new Request(key));
        if (!res) return null;
        return (await res.json()) as CachedGitHubEntry;
      } catch {
        return null;
      }
    },
    async put(key: string, entry: CachedGitHubEntry, ttlSeconds: number): Promise<void> {
      if (ttlSeconds <= 0) return;
      try {
        const res = new Response(JSON.stringify(entry), {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": `public, max-age=${ttlSeconds}`,
          },
        });
        await cfCache.put(new Request(key), res);
      } catch {
        // Cache write errors must never break the user response
      }
    },
  };
}
