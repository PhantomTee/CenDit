/**
 * Builds the Position Map from leaderboard traders and their Centaur open positions.
 * Pure: no network, no framework imports, so it is unit tested directly.
 */
import type { Band } from "@/lib/audit/score";
import type { AssetRef, MapAsset, MapLink, MapSide, MapTrader } from "@/lib/data/types";

export const MAP_MAX_ASSETS = 80;

export interface MapPositionIn {
  traderId: number;
  assetId: number;
  direction: "long" | "short";
  currentReturnPercentage: number | null;
}

export type MapTraderIn = Omit<MapTrader, "openAssets" | "openPositions">;

const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const sideOf = (long: number, short: number): MapSide => (long > short ? "long" : short > long ? "short" : "flat");

export function buildPositionMap(
  traders: MapTraderIn[],
  open: MapPositionIn[],
  assetRefs: Map<number, AssetRef>,
  maxAssets = MAP_MAX_ASSETS,
): { traders: MapTrader[]; assets: MapAsset[]; links: MapLink[]; hiddenAssets: number } {
  const band = new Map<number, Band>(traders.map((t) => [t.traderId, t.band]));

  // One link per trader and asset.
  const pairs = new Map<string, { traderId: number; assetId: number; long: number; short: number; rets: number[] }>();
  for (const p of open) {
    if (!band.has(p.traderId)) continue;
    const k = `${p.traderId}:${p.assetId}`;
    const e = pairs.get(k) ?? { traderId: p.traderId, assetId: p.assetId, long: 0, short: 0, rets: [] };
    if (p.direction === "long") e.long++;
    else e.short++;
    if (typeof p.currentReturnPercentage === "number" && Number.isFinite(p.currentReturnPercentage)) e.rets.push(p.currentReturnPercentage);
    pairs.set(k, e);
  }
  const allLinks: MapLink[] = [...pairs.values()].map((e) => ({
    traderId: e.traderId,
    assetId: e.assetId,
    long: e.long,
    short: e.short,
    side: sideOf(e.long, e.short),
    meanOpenReturnPct: mean(e.rets),
  }));

  // Asset bubbles from distinct traders and their net side.
  const byAsset = new Map<number, { links: MapLink[]; rets: number[] }>();
  for (const [, e] of pairs) {
    const a = byAsset.get(e.assetId) ?? { links: [], rets: [] };
    a.rets.push(...e.rets);
    byAsset.set(e.assetId, a);
  }
  for (const l of allLinks) byAsset.get(l.assetId)!.links.push(l);

  let assets: MapAsset[] = [...byAsset.entries()].map(([id, a]) => {
    const count = (side: MapSide, pass: boolean | null) =>
      a.links.filter((l) => l.side === side && (pass === null || (band.get(l.traderId) === "Pass") === pass)).length;
    const passLong = count("long", true);
    const passShort = count("short", true);
    const restLong = count("long", false);
    const restShort = count("short", false);
    const passNet = Math.sign(passLong - passShort);
    const restNet = Math.sign(restLong - restShort);
    const ref = assetRefs.get(id);
    return {
      id,
      symbol: ref?.symbol ?? `#${id}`,
      name: ref?.name ?? `Asset ${id}`,
      holders: a.links.length,
      longTraders: count("long", null),
      shortTraders: count("short", null),
      passLong,
      passShort,
      restLong,
      restShort,
      meanOpenReturnPct: mean(a.rets),
      split: passNet !== 0 && restNet !== 0 && passNet !== restNet,
    };
  });

  assets.sort((x, y) => y.holders - x.holders || Number(y.split) - Number(x.split) || x.symbol.localeCompare(y.symbol));
  const hiddenAssets = Math.max(0, assets.length - maxAssets);
  assets = assets.slice(0, maxAssets);
  const kept = new Set(assets.map((a) => a.id));
  const links = allLinks.filter((l) => kept.has(l.assetId));

  const out: MapTrader[] = traders.map((t) => {
    const mine = allLinks.filter((l) => l.traderId === t.traderId);
    return { ...t, openAssets: mine.length, openPositions: mine.reduce((s, l) => s + l.long + l.short, 0) };
  });

  return { traders: out, assets, links, hiddenAssets };
}

/* ------------------------------ Trader clusters ------------------------------ */

export interface TraderEdge {
  a: number;
  b: number;
  /** Assets both traders hold open on the same side. */
  assets: { assetId: number; side: "long" | "short" }[];
}

export interface TraderCluster {
  /** 1 is the largest cluster. */
  id: number;
  members: number[];
  /** Assets most often shared inside the cluster, with the side they share. */
  common: { assetId: number; side: "long" | "short"; pairs: number }[];
}

export const MIN_SHARED_ASSETS = 2;

/**
 * Links traders whose open books overlap and groups them into clusters.
 * With no asset chosen, two traders are linked when they hold at least `minShared` of the same assets on the same side.
 * With an asset chosen, only its holders are considered, and two holders are linked when they are on the same side of it.
 */
export function clusterTraders(
  links: MapLink[],
  traderIds: number[],
  opts: { assetId?: number | null; minShared?: number } = {},
): { traderIds: number[]; edges: TraderEdge[]; clusterOf: Map<number, number>; clusters: TraderCluster[] } {
  const minShared = opts.minShared ?? MIN_SHARED_ASSETS;
  const assetId = opts.assetId ?? null;
  const book = new Map<number, Map<number, MapSide>>();
  for (const l of links) {
    const m = book.get(l.traderId) ?? new Map<number, MapSide>();
    m.set(l.assetId, l.side);
    book.set(l.traderId, m);
  }
  const ids = assetId === null ? traderIds : traderIds.filter((t) => book.get(t)?.has(assetId));

  const edges: TraderEdge[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const A = book.get(ids[i]);
      const B = book.get(ids[j]);
      if (!A || !B) continue;
      const shared: TraderEdge["assets"] = [];
      for (const [asset, side] of A) {
        if (side === "flat" || B.get(asset) !== side) continue;
        if (assetId !== null && asset !== assetId) continue;
        shared.push({ assetId: asset, side });
      }
      if (shared.length >= (assetId === null ? minShared : 1)) edges.push({ a: ids[i], b: ids[j], assets: shared });
    }
  }

  // Connected components.
  const parent = new Map<number, number>(ids.map((t) => [t, t]));
  const find = (x: number): number => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (const e of edges) parent.set(find(e.a), find(e.b));
  const groups = new Map<number, number[]>();
  for (const t of ids) {
    const r = find(t);
    groups.set(r, [...(groups.get(r) ?? []), t]);
  }

  const clusters: TraderCluster[] = [...groups.values()]
    .filter((g) => g.length >= 2)
    .sort((x, y) => y.length - x.length || x[0] - y[0])
    .map((members, i) => {
      const inside = new Set(members);
      const tally = new Map<string, { assetId: number; side: "long" | "short"; pairs: number }>();
      for (const e of edges) {
        if (!inside.has(e.a)) continue;
        for (const s of e.assets) {
          const k = `${s.assetId}:${s.side}`;
          const c = tally.get(k) ?? { ...s, pairs: 0 };
          c.pairs++;
          tally.set(k, c);
        }
      }
      return { id: i + 1, members, common: [...tally.values()].sort((x, y) => y.pairs - x.pairs).slice(0, 3) };
    });

  const clusterOf = new Map<number, number>();
  for (const c of clusters) for (const m of c.members) clusterOf.set(m, c.id);
  return { traderIds: ids, edges, clusterOf, clusters };
}

/* ------------------------------ Shareable asset split ------------------------------ */

export type Lean = "long" | "short" | "split evenly";

/** Which way a group leans from its count of long and short traders; null when nobody in it is long or short. */
export function lean(long: number, short: number): Lean | null {
  if (long + short === 0) return null;
  return long > short ? "long" : short > long ? "short" : "split evenly";
}

/** One sentence on where traders who pass the audit sit on an asset compared with the rest. */
export function splitHeadline(a: MapAsset): string {
  const pass = lean(a.passLong, a.passShort);
  const rest = lean(a.restLong, a.restShort);
  if (!pass && !rest) return `The top traders on ${a.symbol} hold it both long and short.`;
  if (!pass) return `No trader who passes the audit is long or short ${a.symbol}. The rest are ${rest}.`;
  if (!rest) return `Only traders who pass the audit are long or short ${a.symbol}, and they are ${pass}.`;
  if (pass === rest) return `On ${a.symbol}, traders who pass the audit and the rest are both ${pass}.`;
  return `On ${a.symbol}, traders who pass the audit are ${pass}. The rest are ${rest}.`;
}

/** The asset's part of a share link: its symbol when that is URL-safe, otherwise its Centaur asset id. */
export function assetSlug(a: Pick<MapAsset, "id" | "symbol">): string {
  return /^[A-Za-z0-9._-]+$/.test(a.symbol) ? a.symbol : String(a.id);
}

/** Finds the asset a share link names: by symbol first (any case), then by asset id. */
export function findAsset<T extends Pick<MapAsset, "id" | "symbol">>(assets: T[], key: string): T | undefined {
  let k = key;
  try {
    k = decodeURIComponent(key);
  } catch {
    // A malformed escape is matched as typed.
  }
  k = k.trim();
  if (!k) return undefined;
  const bySymbol = assets.find((a) => a.symbol.toLowerCase() === k.toLowerCase());
  if (bySymbol) return bySymbol;
  return /^\d+$/.test(k) ? assets.find((a) => a.id === Number(k)) : undefined;
}
