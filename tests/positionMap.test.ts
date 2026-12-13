import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildPositionMap, clusterTraders, type MapTraderIn } from "@/lib/positionMap";
import type { MapLink } from "@/lib/data/types";

vi.mock("server-only", () => ({}));

const trader = (traderId: number, band: "Pass" | "Caution" | "Fail"): MapTraderIn => ({
  traderId,
  name: `T${traderId}`,
  handle: null,
  platform: "X",
  avatarUrl: null,
  score: band === "Pass" ? 80 : 40,
  band,
  headlineRank: traderId,
  auditedRank: traderId,
  scored: 10,
  audienceCount: 1000,
  plain: "",
});
const pos = (traderId: number, assetId: number, direction: "long" | "short", r: number | null = null) => ({ traderId, assetId, direction, currentReturnPercentage: r });
const refs = new Map([[1, { id: 1, symbol: "BTC", name: "Bitcoin" }]]);

describe("position map", () => {
  it("links each trader to each asset once and takes the net side", () => {
    const m = buildPositionMap([trader(1, "Pass")], [pos(1, 1, "long", 2), pos(1, 1, "long", 4), pos(1, 1, "short", null)], refs);
    expect(m.links).toEqual([{ traderId: 1, assetId: 1, long: 2, short: 1, side: "long", meanOpenReturnPct: 3 }]);
    expect(m.traders[0]).toMatchObject({ openAssets: 1, openPositions: 3 });
    expect(m.assets[0]).toMatchObject({ symbol: "BTC", holders: 1, longTraders: 1, shortTraders: 0, meanOpenReturnPct: 3 });
  });

  it("flags an asset where Pass traders lean the other way from the rest", () => {
    const m = buildPositionMap(
      [trader(1, "Pass"), trader(2, "Pass"), trader(3, "Fail"), trader(4, "Caution"), trader(5, "Fail")],
      [pos(1, 1, "short"), pos(2, 1, "short"), pos(3, 1, "long"), pos(4, 1, "long"), pos(5, 1, "short")],
      refs,
    );
    expect(m.assets[0]).toMatchObject({ passLong: 0, passShort: 2, restLong: 2, restShort: 1, split: true });
  });

  it("does not flag an asset when only one group holds it or both lean the same way", () => {
    const onlyRest = buildPositionMap([trader(3, "Fail")], [pos(3, 1, "long")], refs);
    expect(onlyRest.assets[0].split).toBe(false);
    const same = buildPositionMap([trader(1, "Pass"), trader(3, "Fail")], [pos(1, 1, "long"), pos(3, 1, "long")], refs);
    expect(same.assets[0].split).toBe(false);
  });

  it("ignores positions of traders not on the map, labels unknown assets by id and caps the asset count", () => {
    const m = buildPositionMap(
      [trader(1, "Pass")],
      [pos(1, 1, "long"), pos(1, 7, "long"), pos(1, 8, "short"), pos(99, 1, "short")],
      refs,
      2,
    );
    // Ties on holders sort by symbol, so unknown ids "#7" and "#8" stay and BTC is left off.
    expect(m.assets.map((x) => x.symbol)).toEqual(["#7", "#8"]);
    expect(m.hiddenAssets).toBe(1);
    expect(m.links.map((l) => l.assetId).sort()).toEqual([7, 8]);
    expect(m.links.every((l) => l.traderId === 1)).toBe(true);
  });
});

const L = (traderId: number, assetId: number, side: "long" | "short" | "flat"): MapLink => ({ traderId, assetId, side, long: side === "long" ? 1 : 0, short: side === "short" ? 1 : 0, meanOpenReturnPct: null });

describe("trader clusters", () => {
  const links = [
    L(1, 10, "long"), L(1, 20, "short"), L(1, 30, "long"),
    L(2, 10, "long"), L(2, 20, "short"),
    L(3, 20, "short"), L(3, 30, "long"),
    L(4, 10, "short"), L(4, 20, "long"),
    L(5, 10, "long"),
  ];

  it("links traders that share at least two assets on the same side and groups them", () => {
    const c = clusterTraders(links, [1, 2, 3, 4, 5]);
    expect(c.edges.map((e) => [e.a, e.b])).toEqual([[1, 2], [1, 3]]);
    expect(c.clusters).toHaveLength(1);
    expect(c.clusters[0]).toMatchObject({ id: 1, members: [1, 2, 3] });
    expect(c.clusters[0].common[0]).toEqual({ assetId: 20, side: "short", pairs: 2 });
    expect(c.clusterOf.get(4)).toBeUndefined();
    expect(c.clusterOf.get(5)).toBeUndefined();
  });

  it("splits one asset's holders into their long and short camps", () => {
    const c = clusterTraders(links, [1, 2, 3, 4, 5], { assetId: 10 });
    expect(c.traderIds).toEqual([1, 2, 4, 5]);
    expect(c.clusters.map((k) => k.members)).toEqual([[1, 2, 5]]);
    expect(c.clusters[0].common[0]).toMatchObject({ assetId: 10, side: "long" });
    expect(c.clusterOf.get(4)).toBeUndefined();
  });

  it("never links on a flat side", () => {
    const c = clusterTraders([L(1, 10, "flat"), L(2, 10, "flat"), L(1, 20, "long"), L(2, 20, "long")], [1, 2]);
    expect(c.edges).toEqual([]);
  });
});

describe("position map in sample mode", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.CENTAUR_API_KEY;
  });

  it("covers the leaderboard traders with the same scores and only links known bubbles", async () => {
    const { getPositionMap, getLeaderboard } = await import("@/lib/data/service");
    const [map, lb] = await Promise.all([getPositionMap("30D"), getLeaderboard("30D", null)]);
    expect(map.freshness.source).toBe("sample");
    expect(map.data.traders.map((t) => t.traderId).sort()).toEqual(lb.data.rows.map((r) => r.identity.traderId).sort());
    const row = lb.data.rows[0];
    expect(map.data.traders.find((t) => t.traderId === row.identity.traderId)?.score).toBe(row.audit.score);
    const tIds = new Set(map.data.traders.map((t) => t.traderId));
    const aIds = new Set(map.data.assets.map((a) => a.id));
    expect(map.data.links.length).toBeGreaterThan(0);
    expect(map.data.links.every((l) => tIds.has(l.traderId) && aIds.has(l.assetId))).toBe(true);
    for (const a of map.data.assets) expect(a.holders).toBe(map.data.links.filter((l) => l.assetId === a.id).length);
  });
});
