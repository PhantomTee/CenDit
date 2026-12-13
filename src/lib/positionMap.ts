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
