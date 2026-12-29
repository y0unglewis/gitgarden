/**
 * Best-effort per-isolate sliding-window rate guard and in-flight request coalescer.
 *
 * Important limitation: this state lives in process/isolate memory only and does NOT
 * provide global distributed rate limiting or cross-datacenter request deduplication.
 */
export class IsolateRateGuard {
  private readonly buckets = new Map<string, number[]>();

  constructor(
    private readonly maxRequests = 20,
    private readonly windowMs = 60_000,
    private readonly maxKeys = 500,
    private readonly now: () => number = () => Date.now(),
  ) {}

  allow(clientKey: string): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
    const nowMs = this.now();
    const cutoff = nowMs - this.windowMs;

    const existing = this.buckets.get(clientKey) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      const oldest = recent[0]!;
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      this.buckets.set(clientKey, recent);
      return { allowed: false, retryAfterSeconds };
    }

    recent.push(nowMs);
    if (!this.buckets.has(clientKey) && this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(clientKey, recent);
    return { allowed: true };
  }
}

export class InFlightCoalescer<T> {
  private readonly pending = new Map<string, Promise<T>>();

  run(key: string, work: () => Promise<T>): Promise<T> {
    const existing = this.pending.get(key);
    if (existing) {
      return existing;
    }
    const promise = work().finally(() => {
      this.pending.delete(key);
    });
    this.pending.set(key, promise);
    return promise;
  }
}
