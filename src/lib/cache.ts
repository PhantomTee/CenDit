/**
 * Server-side in-memory cache with per-type time to live.
 * On upstream failure, serves the last good value with stale: true instead of an error.
 * Concurrent loads of the same key share one upstream call.
 */
export const TTL = {
  rankings: 60 * 60_000,
  stats: 60 * 60_000,
  positions: 15 * 60_000,
  events: 15 * 60_000,
  feed: 5 * 60_000,
  theses: 6 * 60 * 60_000,
  signals: 15 * 60_000,
  assets: 6 * 60 * 60_000,
} as const;

interface Entry<T> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

export interface Cached<T> {
  value: T;
  fetchedAt: string;
  stale: boolean;
  staleReason: string | null;
}

// Process-wide state on globalThis so every route bundle shares one cache.
const g = globalThis as unknown as { __centaurAuditCache?: { store: Map<string, Entry<unknown>>; inflight: Map<string, Promise<Entry<unknown>>> } };
g.__centaurAuditCache ??= { store: new Map(), inflight: new Map() };
const store = g.__centaurAuditCache.store;
const inflight = g.__centaurAuditCache.inflight;
const MAX_ENTRIES = 2000;

export async function cached<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<Cached<T>> {
  const now = Date.now();
  const hit = store.get(key) as Entry<T> | undefined;
  if (hit && hit.expiresAt > now) return { value: hit.value, fetchedAt: new Date(hit.fetchedAt).toISOString(), stale: false, staleReason: null };

  let p = inflight.get(key) as Promise<Entry<T>> | undefined;
  if (!p) {
    p = loader().then((value) => {
      const e: Entry<T> = { value, fetchedAt: Date.now(), expiresAt: Date.now() + ttlMs };
      if (store.size >= MAX_ENTRIES) {
        const oldest = store.keys().next().value;
        if (oldest !== undefined) store.delete(oldest);
      }
      store.set(key, e);
      return e;
    });
    inflight.set(key, p as Promise<Entry<unknown>>);
    p.then(
      () => inflight.delete(key),
      () => inflight.delete(key),
    );
  }
  try {
    const e = await p;
    return { value: e.value, fetchedAt: new Date(e.fetchedAt).toISOString(), stale: false, staleReason: null };
  } catch (err) {
    if (hit) {
      const reason = err instanceof Error ? err.message : "upstream error";
      return { value: hit.value, fetchedAt: new Date(hit.fetchedAt).toISOString(), stale: true, staleReason: reason };
    }
    throw err;
  }
}

export function clearCache(): void {
  store.clear();
  inflight.clear();
}
