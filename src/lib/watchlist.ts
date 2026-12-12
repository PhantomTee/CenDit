/** Browser-only watchlist in localStorage. No accounts. */
export interface WatchItem {
  traderId: number;
  name: string;
  window: "1D" | "7D" | "30D";
  scoreAtAdd: number;
  bandAtAdd: string;
  addedAt: string;
  source: "live" | "sample";
}

const KEY = "centaur-audit-watchlist-v1";

export function readWatchlist(): WatchItem[] {
  if (typeof window === "undefined") return [];
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? (v as WatchItem[]) : [];
  } catch {
    return [];
  }
}

export function writeWatchlist(items: WatchItem[]): void {
  window.localStorage.setItem(KEY, JSON.stringify(items.slice(0, 50)));
}

export function toggleWatch(item: WatchItem): boolean {
  const list = readWatchlist();
  const i = list.findIndex((x) => x.traderId === item.traderId && x.source === item.source);
  if (i >= 0) {
    list.splice(i, 1);
    writeWatchlist(list);
    return false;
  }
  writeWatchlist([item, ...list]);
  return true;
}
