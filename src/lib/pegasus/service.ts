import "server-only";
/**
 * Pegasus reads. Every call goes through centaur() and the shared cache. Each function
 * returns the data for one screen plus its freshness, and says plainly when Centaur
 * had nothing or more than was read.
 */
import { centaur } from "@/lib/centaur/client";
import { CentaurError } from "@/lib/centaur/errors";
import type { Position, TradeEvent, SourceMessage, TraderDirectoryEntry, Horizon as CHorizon } from "@/lib/centaur/types";
import { cached, TTL } from "@/lib/cache";
import { Fresh } from "@/lib/data/service";
import type { Freshness } from "@/lib/data/types";
import { safeUrl, sanitizeMessageText } from "@/lib/sanitize";
import {
  backtest,
  backtestPeriods,
  HORIZON_DAYS,
  median,
  parsePostUrl,
  portfolioLine,
  r2,
  recapAssets,
  roundNumber,
  samePost,
  seededPick,
  stance,
  talkTable,
  thin,
  winRate,
  wrappedFacts,
  type BacktestStats,
  type CurvePoint,
  type Dir,
  type Horizon,
  type RecapAsset,
  type RecapEvent,
  type Stance,
  type TalkRow,
  type WrappedCall,
  type WrappedFacts,
} from "./calc";

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();
const hourNow = () => Math.floor(Date.now() / 3_600_000) * 3_600_000;
type Query = Record<string, string | number | boolean | undefined | null | (string | number)[]>;

async function mapLimit<T, R>(xs: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, xs.length) }, async () => {
      while (i < xs.length) {
        const idx = i++;
        out[idx] = await fn(xs[idx]);
      }
    }),
  );
  return out;
}

const chunk = <T>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/** Reads every page of a cursor list, up to maxPages. Says whether Centaur had more. */
async function allPages<T>(path: string, q: Query, maxPages: number): Promise<{ rows: T[]; truncated: boolean }> {
  const rows: T[] = [];
  let cursor: string | null = null;
  for (let p = 0; p < maxPages; p++) {
    type Page = { results: T[]; meta: { hasMore: boolean; nextCursor: string | null } };
    const res: { data: Page } = await centaur().get<Page>(path, { ...q, limit: 200, cursor });
    rows.push(...res.data.results);
    if (!res.data.meta.hasMore || !res.data.meta.nextCursor) return { rows, truncated: false };
    cursor = res.data.meta.nextCursor;
  }
  return { rows, truncated: true };
}

/* ------------------------------ Shared lookups ------------------------------ */

export interface AssetLite {
  id: number;
  symbol: string;
  name: string;
}

export interface TraderLite {
  id: number;
  name: string;
  handle: string | null;
  platform: "X" | "TELEGRAM" | null;
  avatarUrl: string | null;
  profileUrl: string | null;
}

async function assetsByIds(ids: number[], fresh: Fresh): Promise<Map<number, AssetLite>> {
  const uniq = [...new Set(ids)].sort((a, b) => a - b);
  const out = new Map<number, AssetLite>();
  for (const part of chunk(uniq, 100)) {
    const rows = fresh.add(
      await cached(`p:assets:${part.join(",")}`, TTL.assets, async () => {
        const r = await centaur().get<{ results: { id: number; symbol: string; name: string }[] }>("/assets", { assetIds: part, limit: 200 });
        return r.data.results.map((a) => ({ id: a.id, symbol: a.symbol, name: a.name }));
      }),
    );
    for (const a of rows) out.set(a.id, a);
  }
  return out;
}

function traderLite(t: TraderDirectoryEntry): TraderLite {
  return {
    id: t.id,
    name: t.name,
    handle: t.source?.handle ?? t.slug ?? null,
    platform: t.source?.platform ?? null,
    avatarUrl: safeUrl(t.source?.avatarUrl ?? t.avatarUrl ?? null),
    profileUrl: safeUrl(t.source?.profileUrl ?? null),
  };
}

async function tradersByIds(ids: number[], fresh: Fresh): Promise<Map<number, TraderLite>> {
  const uniq = [...new Set(ids)].sort((a, b) => a - b);
  const out = new Map<number, TraderLite>();
  for (const part of chunk(uniq, 100)) {
    const rows = fresh.add(
      await cached(`p:traders:${part.join(",")}`, TTL.assets, async () => {
        const r = await centaur().get<{ results: TraderDirectoryEntry[] }>("/traders", { traderIds: part, limit: 200 });
        return r.data.results.map(traderLite);
      }),
    );
    for (const t of rows) out.set(t.id, t);
  }
  return out;
}

const ready = (p: Position, h: CHorizon) => {
  const x = p.timeBasedPerformances?.[h];
  return x && x.status === "ready" && typeof x.returnPercentage === "number" ? x.returnPercentage : null;
};

/* ------------------------------ Portfolio Check ------------------------------ */

export interface HoldingCaller extends TraderLite {
  winRatePct: number | null;
  medianPct: number | null;
  calls: number;
}

export interface Holding {
  ref: string;
  asset: AssetLite;
  longTraders: number;
  shortTraders: number;
  openPositions: number;
  stance: Stance;
  longHolders: TraderLite[];
  shortHolders: TraderLite[];
  callers: HoldingCaller[];
  history: { longCalls: number; longMedianPct: number | null; shortCalls: number; shortMedianPct: number | null };
  recent: { traderName: string; type: string; direction: Dir; at: string; url: string | null }[];
}

export interface PortfolioData {
  holdings: Holding[];
  missing: string[];
  summary: string;
  counts: Record<Stance, number>;
}

export async function getPortfolio(refs: string[]): Promise<{ data: PortfolioData; freshness: Freshness }> {
  const fresh = new Fresh("30D");
  if (!refs.length) return { data: { holdings: [], missing: [], summary: "", counts: { agree: 0, against: 0, split: 0, quiet: 0 } }, freshness: fresh.get() };
  const key = refs.join(",");
  const pos = fresh.add(
    await cached(`p:positioning:${key}`, TTL.signals, async () => {
      const r = await centaur().get<{
        results: { assetId: number; openLongPositionsCount: number; openShortPositionsCount: number; totalOpenPositionsCount: number }[];
        meta: { missingAssetRefs: string[] };
      }>("/assets/positioning", { assetRefs: refs });
      return r.data;
    }),
  );
  const ids = pos.results.map((r) => r.assetId);
  const assets = await assetsByIds(ids, fresh);
  const stats = ids.length
    ? fresh.add(
        await cached(`p:assetstats:${ids.join(",")}`, TTL.signals, async () => {
          const r = await centaur().get<{
            results: { assetId: number; summary: { marketPositioning: { longCount: number; shortCount: number }; topTraderIds: { long: number[]; short: number[] } } }[];
          }>("/assets/stats", { assetIds: ids });
          return r.data.results;
        }),
      )
    : [];

  const since = iso(hourNow() - 180 * DAY);
  const perAsset = await mapLimit(ids, 3, async (assetId) => {
    const callers = fresh.add(
      await cached(`p:callers:${assetId}`, TTL.rankings, async () => {
        const r = await centaur().get<{ results: { traderId: number; positionCount: number; timeBasedPerformance: { winRatePercentage: number | null; medianReturnPercentage: number | null } }[] }>(
          "/traders/rankings",
          { metric: "win_rate", assetIds: [assetId], timeBasedPerformanceWindow: "30D", minPositions: 2, limit: 3 },
        );
        return r.data.results;
      }),
    );
    const hist = fresh.add(
      await cached(`p:asset-history:${assetId}:${since.slice(0, 13)}`, TTL.positions, async () => {
        const r = await centaur().get<{ results: Position[] }>("/positions", { assetIds: [assetId], startTime: since, limit: 200 });
        return r.data.results;
      }),
    );
    const recent = fresh.add(
      await cached(`p:asset-feed:${assetId}`, TTL.feed, async () => {
        const r = await centaur().get<{
          results: { writtenAt: string; source: { url: string | null }; trader: { name: string }; events: { type: string; direction: Dir; assetId: number; timeOfEvent: string }[] }[];
        }>("/feed", { assetIds: [assetId], limit: 5, kinds: "trade" });
        return r.data.results;
      }),
    );
    return { assetId, callers, hist, recent };
  });

  const traderIds = [
    ...stats.flatMap((s) => [...s.summary.topTraderIds.long.slice(0, 4), ...s.summary.topTraderIds.short.slice(0, 4)]),
    ...perAsset.flatMap((p) => p.callers.map((c) => c.traderId)),
  ];
  const traders = await tradersByIds(traderIds, fresh);
  const who = (id: number): TraderLite => traders.get(id) ?? { id, name: `Trader ${id}`, handle: null, platform: null, avatarUrl: null, profileUrl: null };

  const holdings: Holding[] = pos.results.map((p) => {
    const asset = assets.get(p.assetId) ?? { id: p.assetId, symbol: `#${p.assetId}`, name: "Unknown asset" };
    const st = stats.find((s) => s.assetId === p.assetId);
    const longTraders = st?.summary.marketPositioning.longCount ?? 0;
    const shortTraders = st?.summary.marketPositioning.shortCount ?? 0;
    const extra = perAsset.find((x) => x.assetId === p.assetId)!;
    const longs = extra.hist.filter((h) => h.direction === "long").map((h) => ready(h, "30D")).filter((x): x is number => x !== null);
    const shorts = extra.hist.filter((h) => h.direction === "short").map((h) => ready(h, "30D")).filter((x): x is number => x !== null);
    const ref = refs.find((r) => r.toUpperCase() === asset.symbol.toUpperCase()) ?? asset.symbol;
    return {
      ref,
      asset,
      longTraders,
      shortTraders,
      openPositions: p.totalOpenPositionsCount,
      stance: stance({ longTraders, shortTraders }),
      longHolders: (st?.summary.topTraderIds.long ?? []).slice(0, 4).map(who),
      shortHolders: (st?.summary.topTraderIds.short ?? []).slice(0, 4).map(who),
      callers: extra.callers.map((c) => ({ ...who(c.traderId), winRatePct: c.timeBasedPerformance.winRatePercentage, medianPct: c.timeBasedPerformance.medianReturnPercentage, calls: c.positionCount })),
      history: {
        longCalls: longs.length,
        longMedianPct: median(longs) === null ? null : r2(median(longs)!),
        shortCalls: shorts.length,
        shortMedianPct: median(shorts) === null ? null : r2(median(shorts)!),
      },
      recent: extra.recent.slice(0, 4).flatMap((g) =>
        g.events.filter((e) => e.assetId === p.assetId).slice(0, 1).map((e) => ({ traderName: g.trader.name, type: e.type, direction: e.direction, at: e.timeOfEvent, url: safeUrl(g.source.url) })),
      ),
    };
  });
  holdings.sort((a, b) => refs.indexOf(a.ref) - refs.indexOf(b.ref));
  const stances = holdings.map((h) => h.stance);
  const counts = { agree: 0, against: 0, split: 0, quiet: 0 } as Record<Stance, number>;
  stances.forEach((s) => counts[s]++);
  return { data: { holdings, missing: pos.meta.missingAssetRefs ?? [], summary: holdings.length ? portfolioLine(stances) : "", counts }, freshness: fresh.get() };
}

/* ------------------------------ Copy Backtest ------------------------------ */

export type PickMetric = "win_rate" | "avg_return" | "median_return" | "sharpe_ratio";
export interface BacktestParams {
  metric: PickMetric;
  top: number;
  horizon: Horizon;
  side: "both" | "long" | "short";
  days: number;
}

export interface BacktestData {
  params: BacktestParams;
  periods: ReturnType<typeof backtestPeriods>;
  picked: (TraderLite & { pickValue: number | null; pickCalls: number })[];
  cohort: { stats: BacktestStats; curve: CurvePoint[] };
  rest: { stats: BacktestStats; curve: CurvePoint[] };
  candidates: number;
  truncated: boolean;
}

const PERF_KEY: Record<PickMetric, "winRatePercentage" | "averageReturnPercentage" | "medianReturnPercentage" | "sharpeRatio"> = {
  win_rate: "winRatePercentage",
  avg_return: "averageReturnPercentage",
  median_return: "medianReturnPercentage",
  sharpe_ratio: "sharpeRatio",
};

export async function getBacktest(params: BacktestParams): Promise<{ data: BacktestData; freshness: Freshness }> {
  const fresh = new Fresh(params.horizon);
  const periods = backtestPeriods(hourNow(), params.days, params.horizon);
  // Candidates: the 50 most active traders in the pick period, with their pick-period performance.
  const ranked = fresh.add(
    await cached(`p:bt-rank:${params.horizon}:${periods.pickStart}`, TTL.rankings, async () => {
      const r = await centaur().get<{
        results: { traderId: number; positionCount: number; timeBasedPerformance: Record<string, number | null> & { coverage: { scoredPositionsCount: number } } }[];
      }>("/traders/rankings", { metric: "position_count", timeBasedPerformanceWindow: params.horizon, startTime: periods.pickStart, endTime: periods.pickEnd, limit: 50 });
      return r.data.results;
    }),
  );
  const eligible = ranked.filter((r) => r.timeBasedPerformance.coverage?.scoredPositionsCount >= 5 && typeof r.timeBasedPerformance[PERF_KEY[params.metric]] === "number");
  eligible.sort((a, b) => (b.timeBasedPerformance[PERF_KEY[params.metric]] as number) - (a.timeBasedPerformance[PERF_KEY[params.metric]] as number));
  const pickedIds = eligible.slice(0, params.top).map((r) => r.traderId);
  const allIds = ranked.map((r) => r.traderId);

  let truncated = false;
  const positions = (
    await mapLimit(chunk(allIds, 25), 2, async (ids) => {
      const got = fresh.add(
        await cached(`p:bt-pos:${ids.join(",")}:${periods.testStart}`, TTL.positions, async () =>
          allPages<Position>("/positions", { traderIds: ids, startTime: periods.testStart, endTime: periods.testEnd }, 6),
        ),
      );
      truncated ||= got.truncated;
      return got.rows;
    })
  ).flat();

  const calls = positions
    .filter((p) => params.side === "both" || p.direction === params.side)
    .map((p) => ({ traderId: p.traderId, openAt: p.openAt, ret: ready(p, params.horizon) }))
    .filter((c): c is { traderId: number; openAt: string; ret: number } => c.ret !== null);
  const inCohort = calls.filter((c) => pickedIds.includes(c.traderId));
  const outCohort = calls.filter((c) => !pickedIds.includes(c.traderId));
  const a = backtest(inCohort);
  const b = backtest(outCohort);
  const traders = await tradersByIds(pickedIds, fresh);
  const picked = pickedIds.map((id) => {
    const r = ranked.find((x) => x.traderId === id)!;
    const t = traders.get(id) ?? { id, name: `Trader ${id}`, handle: null, platform: null, avatarUrl: null, profileUrl: null };
    return { ...t, pickValue: r.timeBasedPerformance[PERF_KEY[params.metric]] as number | null, pickCalls: r.timeBasedPerformance.coverage?.scoredPositionsCount ?? 0 };
  });
  return {
    data: { params, periods, picked, cohort: { stats: a.stats, curve: thin(a.curve) }, rest: { stats: b.stats, curve: thin(b.curve) }, candidates: ranked.length, truncated },
    freshness: fresh.get(),
  };
}

/* ------------------------------ Check This Post ------------------------------ */

export interface CheckData {
  url: string;
  platform: "X" | "TELEGRAM";
  handle: string;
  trader: TraderLite | null;
  status: "not_tracked" | "not_read" | "no_trade" | "trade";
  message: { text: string | null; writtenAt: string; url: string | null } | null;
  trades: {
    type: string;
    direction: Dir;
    asset: AssetLite;
    price: number | null;
    at: string;
    returns: Record<Horizon, number | null>;
    open: boolean;
  }[];
  record: { assetSymbol: string; calls: number; winRatePct: number | null; medianPct: number | null; overallCalls: number; overallWinRatePct: number | null; overallMedianPct: number | null }[];
}

export class BadInput extends Error {}

export async function checkPost(input: string): Promise<{ data: CheckData; freshness: Freshness }> {
  const post = parsePostUrl(input);
  if (!post) throw new BadInput("Paste a link to one post on X (x.com/name/status/...) or Telegram (t.me/channel/123).");
  const fresh = new Fresh("30D");
  const base: CheckData = { url: post.url, platform: post.platform, handle: post.handle, trader: null, status: "not_tracked", message: null, trades: [], record: [] };

  const found = fresh.add(
    await cached(`p:trader-search:${post.handle}`, TTL.assets, async () => {
      const r = await centaur().get<{ results: TraderDirectoryEntry[] }>("/traders", { search: post.handle, limit: 20 });
      return r.data.results.map(traderLite);
    }),
  );
  const trader = found.find((t) => t.handle?.toLowerCase() === post.handle || t.profileUrl?.toLowerCase().includes(`/${post.handle}`)) ?? null;
  if (!trader) return { data: base, freshness: fresh.get() };
  base.trader = trader;
  base.status = "not_read";

  const window = post.postedAt
    ? { startTime: iso(Date.parse(post.postedAt) - 2 * 3_600_000), endTime: iso(Date.parse(post.postedAt) + 2 * 3_600_000) }
    : { startTime: iso(hourNow() - 90 * DAY) };
  const msgs = fresh.add(
    await cached(`p:msgs:${trader.id}:${window.startTime}`, TTL.positions, async () => allPages<SourceMessage>("/messages", { traderIds: [trader.id], ...window }, post.postedAt ? 1 : 5)),
  );
  const msg = msgs.rows.find((m) => samePost(m.source.preview.url, post));
  if (!msg) return { data: base, freshness: fresh.get() };
  base.message = { text: sanitizeMessageText(msg.source.preview.text), writtenAt: msg.source.preview.writtenAt, url: safeUrl(msg.source.preview.url) };

  const t0 = Date.parse(msg.source.preview.writtenAt);
  const events = fresh.add(
    await cached(`p:msg-events:${msg.id}`, TTL.events, async () => {
      const r = await allPages<TradeEvent>("/events", { traderIds: [trader.id], startTime: iso(t0 - DAY), endTime: iso(t0 + DAY) }, 3);
      return r.rows.filter((e) => e.messageId === msg.id && !e.autoGenerated);
    }),
  );
  if (!events.length) {
    base.status = "no_trade";
    return { data: base, freshness: fresh.get() };
  }
  base.status = "trade";
  const posIds = [...new Set(events.map((e) => e.positionId))];
  const positions = fresh.add(
    await cached(`p:posids:${posIds.join(",")}`, TTL.positions, async () => (await centaur().get<{ results: Position[] }>("/positions", { positionIds: posIds, limit: 200 })).data.results),
  );
  const open = fresh.add(
    await cached(`p:open:${trader.id}`, TTL.positions, async () => (await centaur().get<{ results: { id: number }[] }>("/positions/open", { traderIds: [trader.id], limit: 200 })).data.results.map((o) => o.id)),
  );
  const assets = await assetsByIds(events.map((e) => e.assetId), fresh);
  base.trades = events.map((e) => {
    const p = positions.find((x) => x.id === e.positionId);
    return {
      type: e.type,
      direction: e.direction,
      asset: assets.get(e.assetId) ?? { id: e.assetId, symbol: `#${e.assetId}`, name: "Unknown asset" },
      price: e.price,
      at: e.timeOfEvent,
      returns: { "1D": p ? ready(p, "1D") : null, "7D": p ? ready(p, "7D") : null, "30D": p ? ready(p, "30D") : null },
      open: open.includes(e.positionId),
    };
  });

  const assetIds = [...new Set(events.map((e) => e.assetId))];
  const yearAgo = iso(hourNow() - 365 * DAY);
  const all = fresh.add(await cached(`p:trader-pos:${trader.id}:${yearAgo.slice(0, 10)}`, TTL.positions, async () => allPages<Position>("/positions", { traderIds: [trader.id], startTime: yearAgo }, 5)));
  const overall = all.rows.map((p) => ready(p, "30D")).filter((x): x is number => x !== null);
  base.record = assetIds.map((id) => {
    const on = all.rows.filter((p) => p.assetId === id).map((p) => ready(p, "30D")).filter((x): x is number => x !== null);
    const wr = winRate(on);
    const ow = winRate(overall);
    return {
      assetSymbol: assets.get(id)?.symbol ?? `#${id}`,
      calls: on.length,
      winRatePct: wr === null ? null : r2(wr),
      medianPct: median(on) === null ? null : r2(median(on)!),
      overallCalls: overall.length,
      overallWinRatePct: ow === null ? null : r2(ow),
      overallMedianPct: median(overall) === null ? null : r2(median(overall)!),
    };
  });
  return { data: base, freshness: fresh.get() };
}

/* ------------------------------ Trader Wrapped ------------------------------ */

export interface WrappedData {
  trader: TraderLite;
  year: number;
  facts: WrappedFacts;
  messages: number | null;
  truncated: boolean;
}

export async function getWrapped(traderId: number): Promise<{ data: WrappedData; freshness: Freshness }> {
  const fresh = new Fresh("30D");
  const traders = await tradersByIds([traderId], fresh);
  const trader = traders.get(traderId);
  if (!trader) throw new CentaurError({ kind: "unknown", status: 404, code: "NOT_FOUND", message: "Centaur has no trader with that id." });
  const year = new Date().getUTCFullYear();
  const start = iso(Date.UTC(year, 0, 1));
  const pos = fresh.add(await cached(`p:wrap-pos:${traderId}:${year}`, TTL.positions, async () => allPages<Position>("/positions", { traderIds: [traderId], startTime: start }, 5)));
  const closes = fresh.add(
    await cached(`p:wrap-close:${traderId}:${year}`, TTL.events, async () => allPages<TradeEvent>("/events", { traderIds: [traderId], startTime: start, types: "close" }, 5)),
  );
  const assets = await assetsByIds(pos.rows.map((p) => p.assetId), fresh);
  const closeAt = new Map(closes.rows.map((e) => [e.positionId, e.timeOfEvent]));
  const calls: WrappedCall[] = pos.rows.map((p) => {
    const h: Horizon | null = ready(p, "30D") !== null ? "30D" : ready(p, "7D") !== null ? "7D" : null;
    return {
      id: p.id,
      assetId: p.assetId,
      symbol: assets.get(p.assetId)?.symbol ?? `#${p.assetId}`,
      direction: p.direction,
      openAt: p.openAt,
      closeAt: closeAt.get(p.id) ?? null,
      ret: h ? ready(p, h) : null,
      horizon: h,
    };
  });
  let messages: number | null = null;
  try {
    const act = fresh.add(
      await cached(`p:wrap-act:${traderId}:${year}`, TTL.events, async () => {
        const r = await centaur().get<{ results: { messageCount: number }[] }>("/activity-summaries", { traderIds: [traderId], groupBy: "trader", interval: "week", startTime: start });
        return r.data.results;
      }),
    );
    messages = act.reduce((s, r) => s + r.messageCount, 0);
  } catch {
    messages = null;
  }
  return { data: { trader, year, facts: wrappedFacts(calls, new Date().toISOString()), messages, truncated: pos.truncated }, freshness: fresh.get() };
}

/** The most active traders this year, for the Wrapped picker. */
export async function getWrappedPicks(): Promise<{ data: (TraderLite & { calls: number })[]; freshness: Freshness }> {
  const fresh = new Fresh(null);
  const year = new Date().getUTCFullYear();
  const top = fresh.add(
    await cached(`p:wrap-top:${year}`, TTL.rankings, async () => {
      const r = await centaur().get<{ results: { traderId: number; positionCount: number }[] }>("/traders/rankings", { metric: "position_count", startTime: iso(Date.UTC(year, 0, 1)), limit: 24 });
      return r.data.results;
    }),
  );
  const traders = await tradersByIds(top.map((t) => t.traderId), fresh);
  return { data: top.filter((t) => traders.has(t.traderId)).map((t) => ({ ...traders.get(t.traderId)!, calls: t.positionCount })), freshness: fresh.get() };
}

/* ------------------------------ Follow or Fade ------------------------------ */

export interface RoundCall {
  n: number;
  asset: AssetLite;
  direction: Dir;
  openAt: string;
  openPrice: number | null;
  quote: string | null;
  ret7d: number;
  trader: TraderLite;
  url: string | null;
}

export interface RoundData {
  round: number;
  day: string;
  calls: RoundCall[];
  pool: number;
}

export async function getRound(): Promise<{ data: RoundData; freshness: Freshness }> {
  const fresh = new Fresh("7D");
  const day = new Date().toISOString().slice(0, 10);
  const start = iso(Date.parse(day) - 120 * DAY);
  const end = iso(Date.parse(day) - 8 * DAY);
  const top = fresh.add(
    await cached(`p:round-top:${day}`, TTL.rankings, async () => {
      const r = await centaur().get<{ results: { traderId: number }[] }>("/traders/rankings", { metric: "position_count", startTime: start, endTime: end, limit: 40 });
      return r.data.results.map((x) => x.traderId);
    }),
  );
  const pool = (
    await mapLimit(chunk(top, 20), 2, async (ids) =>
      fresh.add(await cached(`p:round-pos:${ids.join(",")}:${day}`, TTL.positions, async () => (await allPages<Position>("/positions", { traderIds: ids, startTime: start, endTime: end }, 4)).rows)),
    )
  )
    .flat()
    .filter((p) => ready(p, "7D") !== null && p.openPrice !== null);
  const picked = seededPick(pool, `pegasus-${day}`, 10);
  const assets = await assetsByIds(picked.map((p) => p.assetId), fresh);
  const traders = await tradersByIds(picked.map((p) => p.traderId), fresh);
  const msgUrl = new Map<number, string | null>();
  try {
    const evs = await mapLimit(picked, 3, async (p) =>
      fresh.add(
        await cached(`p:round-ev:${p.id}`, TTL.events, async () => {
          const r = await centaur().get<{ results: TradeEvent[] }>("/events", { positionIds: [p.id], types: "open", limit: 5 });
          return r.data.results;
        }),
      ),
    );
    const mids = evs.flat().map((e) => e.messageId).filter((x): x is string => Boolean(x));
    if (mids.length) {
      const msgs = fresh.add(await cached(`p:round-msgs:${day}`, TTL.positions, async () => (await centaur().get<{ results: SourceMessage[] }>("/messages", { ids: mids, limit: 50 })).data.results));
      for (const e of evs.flat()) msgUrl.set(e.positionId, safeUrl(msgs.find((m) => m.id === e.messageId)?.source.preview.url ?? null));
    }
  } catch {
    /* links are a bonus; the round still works without them */
  }
  const calls = picked.map((p, i) => ({
    n: i + 1,
    asset: assets.get(p.assetId) ?? { id: p.assetId, symbol: `#${p.assetId}`, name: "Unknown asset" },
    direction: p.direction,
    openAt: p.openAt,
    openPrice: p.openPrice,
    quote: p.quoteSymbol,
    ret7d: ready(p, "7D") as number,
    trader: traders.get(p.traderId) ?? { id: p.traderId, name: `Trader ${p.traderId}`, handle: null, platform: null, avatarUrl: null, profileUrl: null },
    url: msgUrl.get(p.id) ?? null,
  }));
  return { data: { round: roundNumber(day), day, calls, pool: pool.length }, freshness: fresh.get() };
}

/* ------------------------------ Daily Recap ------------------------------ */

export interface RecapData {
  from: string;
  to: string;
  messages: number;
  events: number;
  traders: number;
  opens: number;
  closes: number;
  longShare: number | null;
  assets: RecapAsset[];
  piledInto: RecapAsset[];
  exits: RecapAsset[];
  latest: { trader: string; traderId: number; type: string; direction: Dir; symbol: string; at: string; url: string | null }[];
  truncated: boolean;
}

export async function getRecap(): Promise<{ data: RecapData; freshness: Freshness }> {
  const fresh = new Fresh("1D");
  const to = hourNow();
  const from = to - DAY;
  const got = fresh.add(
    await cached(`p:recap:${to}`, TTL.feed, async () =>
      allPages<{
        id: string;
        writtenAt: string;
        source: { url: string | null };
        trader: { id: number; name: string };
        events: { type: RecapEvent["type"]; direction: Dir; traderId: number; assetId: number; timeOfEvent: string; asset: { symbol: string; name: string } }[];
      }>("/feed", { startTime: iso(from), endTime: iso(to), kinds: "trade" }, 5),
    ),
  );
  const events: RecapEvent[] = got.rows.flatMap((g) =>
    g.events.map((e) => ({ type: e.type, direction: e.direction, traderId: e.traderId, assetId: e.assetId, symbol: e.asset?.symbol ?? `#${e.assetId}`, name: e.asset?.name ?? "", at: e.timeOfEvent })),
  );
  const assets = recapAssets(events);
  const opens = events.filter((e) => e.type === "open" || e.type === "increase");
  return {
    data: {
      from: iso(from),
      to: iso(to),
      messages: got.rows.length,
      events: events.length,
      traders: new Set(events.map((e) => e.traderId)).size,
      opens: opens.length,
      closes: events.filter((e) => e.type === "close" || e.type === "decrease").length,
      longShare: opens.length ? r2((opens.filter((e) => e.direction === "long").length / opens.length) * 100) : null,
      assets: assets.slice(0, 12),
      piledInto: [...assets].filter((a) => a.openLong + a.openShort > 0).sort((a, b) => b.openLong + b.openShort - (a.openLong + a.openShort)).slice(0, 5),
      exits: [...assets].filter((a) => a.closes > 0).sort((a, b) => b.closes - a.closes).slice(0, 5),
      latest: got.rows.slice(0, 8).flatMap((g) =>
        g.events.slice(0, 1).map((e) => ({ trader: g.trader.name, traderId: g.trader.id, type: e.type, direction: e.direction, symbol: e.asset?.symbol ?? `#${e.assetId}`, at: e.timeOfEvent, url: safeUrl(g.source.url) })),
      ),
      truncated: got.truncated,
    },
    freshness: fresh.get(),
  };
}

/* ------------------------------ Talk vs Trade ------------------------------ */

export interface TalkData {
  available: boolean;
  reason: string | null;
  days: number;
  views: number;
  followed: number;
  followPct: number | null;
  traders: (TalkRow & { trader: TraderLite })[];
  assets: (TalkRow & { asset: AssetLite })[];
  truncated: boolean;
}

export async function getTalk(days = 30): Promise<{ data: TalkData; freshness: Freshness }> {
  const fresh = new Fresh("7D");
  const to = hourNow();
  const from = iso(to - days * DAY);
  const empty: TalkData = { available: false, reason: null, days, views: 0, followed: 0, followPct: null, traders: [], assets: [], truncated: false };
  let views: { rows: { traderId: number; assetId: number; direction: Dir; writtenAt: string }[]; truncated: boolean };
  try {
    views = fresh.add(await cached(`p:views:${from}`, TTL.positions, async () => allPages<{ traderId: number; assetId: number; direction: Dir; writtenAt: string }>("/views", { startTime: from }, 5)));
  } catch (e) {
    if (e instanceof CentaurError && (e.status === 403 || e.status === 401)) {
      return { data: { ...empty, reason: "This API key cannot read trade views (Centaur's views.read permission, in beta)." }, freshness: fresh.get() };
    }
    throw e;
  }
  if (!views.rows.length) return { data: { ...empty, available: true, reason: "Centaur returned no trade views for this window." }, freshness: fresh.get() };
  const traderIds = [...new Set(views.rows.map((v) => v.traderId))];
  const opens = (
    await mapLimit(chunk(traderIds, 25), 2, async (ids) =>
      fresh.add(await cached(`p:talk-pos:${ids.join(",")}:${from}`, TTL.positions, async () => (await allPages<Position>("/positions", { traderIds: ids, startTime: from }, 4)).rows)),
    )
  )
    .flat()
    .map((p) => ({ traderId: p.traderId, assetId: p.assetId, direction: p.direction, openAt: p.openAt }));
  const byTrader = talkTable(views.rows, opens, "traderId").slice(0, 15);
  const byAsset = talkTable(views.rows, opens, "assetId").slice(0, 15);
  const traders = await tradersByIds(byTrader.map((r) => r.key), fresh);
  const assets = await assetsByIds(byAsset.map((r) => r.key), fresh);
  const followed = talkTable(views.rows, opens, "traderId").reduce((s, r) => s + r.followed, 0);
  return {
    data: {
      available: true,
      reason: null,
      days,
      views: views.rows.length,
      followed,
      followPct: views.rows.length ? r2((followed / views.rows.length) * 100) : null,
      traders: byTrader.map((r) => ({ ...r, trader: traders.get(r.key) ?? { id: r.key, name: `Trader ${r.key}`, handle: null, platform: null, avatarUrl: null, profileUrl: null } })),
      assets: byAsset.map((r) => ({ ...r, asset: assets.get(r.key) ?? { id: r.key, symbol: `#${r.key}`, name: "Unknown asset" } })),
      truncated: views.truncated,
    },
    freshness: fresh.get(),
  };
}

export { HORIZON_DAYS };
