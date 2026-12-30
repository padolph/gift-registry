interface RateLimitOptions {
  max: number;
  windowMs: number;
  /** The most addresses to remember at once. */
  maxKeys?: number;
}

export interface RateLimit {
  /** Counts a try and says whether it's allowed. */
  (key: string, now?: number): boolean;
  size(): number;
}

/** Limits how often each address can try something. Kept in memory, because the app runs as one process. */
export function createRateLimit({ max, windowMs, maxKeys = 10_000 }: RateLimitOptions): RateLimit {
  const windows = new Map<string, { count: number; endsAt: number }>();

  const allow = (key: string, now = Date.now()) => {
    const current = windows.get(key);
    if (current && now < current.endsAt) {
      current.count += 1;
      return current.count <= max;
    }
    for (const [other, { endsAt }] of windows) {
      if (now >= endsAt) windows.delete(other);
    }
    // Under a flood of addresses, forgetting the oldest beats running out of memory.
    const [oldest] = windows.keys();
    if (windows.size >= maxKeys && oldest !== undefined) windows.delete(oldest);
    windows.set(key, { count: 1, endsAt: now + windowMs });
    return true;
  };
  return Object.assign(allow, { size: () => windows.size });
}
