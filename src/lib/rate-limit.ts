const hits = new Map<string, number[]>();

/** In-memory sliding window: enough for a single server process. Returns false when over the limit. */
export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (hits.size > 10_000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) return false;
  recent.push(now);
  hits.set(key, recent);
  return true;
}
