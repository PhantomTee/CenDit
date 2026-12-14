import { staticFile } from "remotion";
import { clusterTraders, splitHeadline } from "../../src/lib/positionMap";
import type { MapAsset, MapLink, MapTrader } from "../../src/lib/data/types";

/** Plain names for the audit's downgrade reasons, the same wording as the dashboard. */
export const REASON_LABEL: Record<string, string> = {
  small_sample: "Too few scored calls",
  low_coverage: "Most calls never scored",
  outlier_dependence: "A few big wins carry it",
  one_direction: "Only ever long or short",
  single_asset: "One asset carries it",
  negative_median: "Typical call loses",
  window_contradiction: "Windows disagree",
  evidence_weak: "Weak source evidence",
  low_win_rate: "Low win rate",
  negative_sharpe: "Gains do not cover swings",
};

type Row = {
  identity: { traderId: number; name: string; handle: string | null };
  audit: { score: number; band: "Pass" | "Caution" | "Fail" };
  verdict: { reasons: string[] };
  headlineRank: number;
  auditedRank: number;
  headlineValue: number;
};

export type Film = {
  capturedAt: string;
  live: boolean;
  window: string;
  n: number;
  pass: number;
  board: { rank: number; trust: number; name: string; ret: number; id: number }[];
  fall: { id: number; name: string; rank: number; trust: number; score: number; band: string; reasons: string[] };
  reasons: { label: string; count: number }[];
  map: { traders: MapTrader[]; assets: MapAsset[]; links: MapLink[]; positions: number };
  biggestCluster: { size: number; share: number };
  split: { asset: MapAsset; headline: string } | null;
};

export async function loadFilm(): Promise<Film> {
  const raw = await fetch(staticFile("data.json")).then((r) => r.json());
  const lb = raw.leaderboard;
  const rows: Row[] = lb.data.rows;
  const byReturn = [...rows].sort((a, b) => a.headlineRank - b.headlineRank);
  const fall = [...rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0];

  const counts = new Map<string, number>();
  for (const r of rows) for (const c of r.verdict.reasons) counts.set(c, (counts.get(c) ?? 0) + 1);
  const reasons = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code, count]) => ({ label: REASON_LABEL[code] ?? code, count }));

  const m = raw.map.data;
  const traders: MapTrader[] = m.traders.filter((t: MapTrader) => t.openPositions > 0);
  const { clusters } = clusterTraders(m.links, traders.map((t) => t.traderId));
  const total = traders.reduce((s, t) => s + t.openPositions, 0);
  const size = (id: number) => traders.find((t) => t.traderId === id)?.openPositions ?? 0;
  const big = clusters[0];
  const splitAsset: MapAsset | undefined = m.assets.find((a: MapAsset) => a.split);

  // Show the list down to the faller's own row, so the drop starts from where they really sit.
  const shown = Math.min(Math.max(10, fall.headlineRank), 12);
  return {
    capturedAt: raw.capturedAt,
    live: lb.freshness?.source === "live",
    window: lb.data.window,
    n: rows.length,
    pass: rows.filter((r) => r.audit.band === "Pass").length,
    board: byReturn.slice(0, shown).map((r) => ({ rank: r.headlineRank, trust: r.auditedRank, name: r.identity.name, ret: r.headlineValue, id: r.identity.traderId })),
    fall: {
      id: fall.identity.traderId,
      name: fall.identity.name,
      rank: fall.headlineRank,
      trust: fall.auditedRank,
      score: fall.audit.score,
      band: fall.audit.band,
      reasons: fall.verdict.reasons.map((c) => REASON_LABEL[c] ?? c),
    },
    reasons,
    map: { traders, assets: m.assets, links: m.links, positions: total },
    biggestCluster: big ? { size: big.members.length, share: big.members.reduce((s, id) => s + size(id), 0) / Math.max(1, total) } : { size: 0, share: 0 },
    split: splitAsset ? { asset: splitAsset, headline: splitHeadline(splitAsset) } : null,
  };
}
