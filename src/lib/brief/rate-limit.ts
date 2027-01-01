export const REVIEW_LIMIT = 5;
export const REVIEW_WINDOW_MS = 60_000;
const MAX_TRACKED = 5000;

export type HitStore = Map<string, number[]>;

/**
 * Sliding window: at most `limit` calls per `windowMs` for one key.
 * The store lives in memory, so counts reset when the server restarts and
 * are not shared between server instances.
 */
export function takeSlot(
  store: HitStore,
  key: string,
  now: number,
  limit = REVIEW_LIMIT,
  windowMs = REVIEW_WINDOW_MS,
): { allowed: true } | { allowed: false; retryAfterSeconds: number } {
  const recent = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  const oldest = recent[0];
  if (recent.length >= limit && oldest !== undefined) {
    store.set(key, recent);
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  recent.push(now);
  store.set(key, recent);
  if (store.size > MAX_TRACKED) {
    for (const [k, hits] of store) {
      if (hits.every((t) => now - t >= windowMs)) store.delete(k);
    }
    if (store.size > MAX_TRACKED) store.clear();
  }
  return { allowed: true };
}
