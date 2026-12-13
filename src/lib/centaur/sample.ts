/**
 * Sample transport. Answers the same paths as the live API with responses shaped like
 * Centaur API v2, computed from the labelled sample dataset. Never used when a key is set.
 */
import { CentaurError } from "./errors";
import type {
  Envelope,
  Horizon,
  RankingsQueryBody,
  TraderStats,
  WindowPerformance,
} from "./types";
import {
  SAMPLE_ASSETS,
  SAMPLE_EVENTS,
  SAMPLE_MESSAGES,
  SAMPLE_NOW,
  SAMPLE_OPEN,
  SAMPLE_POSITIONS,
  SAMPLE_PROFILES,
  SAMPLE_THESES,
  identityOf,
} from "./sampleData";

type Query = Record<string, unknown>;
const H: Horizon[] = ["1D", "7D", "30D"];
const r2 = (x: number) => Math.round(x * 100) / 100;

function env<T>(data: T): Envelope<T> {
  return { success: true, data, requestId: `sample-${Math.floor(Math.random() * 1e9)}` };
}

function ids(v: unknown): number[] | null {
  if (v === undefined || v === null || v === "") return null;
  return String(v)
    .split(",")
    .map((x) => Number(x.trim()))
    .filter((x) => Number.isFinite(x));
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}
function sd(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs)!;
  const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1);
  return v > 0 ? Math.sqrt(v) : null;
}

function windowPerf(traderId: number, h: Horizon, filter: (p: (typeof SAMPLE_POSITIONS)[number]) => boolean = () => true): WindowPerformance {
  const ps = SAMPLE_POSITIONS.filter((p) => p.traderId === traderId && filter(p));
  const rets = ps
    .map((p) => p.timeBasedPerformances[h])
    .filter((x) => x && x.status === "ready" && x.returnPercentage !== null)
    .map((x) => x!.returnPercentage as number);
  const m = mean(rets);
  const s = sd(rets);
  const worked = SAMPLE_PROFILES.find((p) => p.id === traderId)?.archetype === "worked";
  return {
    window: h,
    averageReturnPercentage: m === null ? null : r2(m),
    medianReturnPercentage: rets.length ? r2(median(rets)!) : null,
    winRatePercentage: rets.length ? r2((rets.filter((x) => x > 0).length / rets.length) * 100) : null,
    sharpeRatio: worked && h === "30D" ? null : m !== null && s ? r2(m / s) : null,
    positionsCount: ps.length,
    coverage: { sampledPositionsCount: ps.length, scoredPositionsCount: rets.length, ratio: ps.length ? r2(rets.length / ps.length) : null },
  };
}

function traderStats(id: number): TraderStats | null {
  const p = SAMPLE_PROFILES.find((x) => x.id === id);
  if (!p) return null;
  const ps = SAMPLE_POSITIONS.filter((x) => x.traderId === id);
  const counts = new Map<number, number>();
  ps.forEach((x) => counts.set(x.assetId, (counts.get(x.assetId) ?? 0) + 1));
  const longCount = ps.filter((x) => x.direction === "long").length;
  const shortCount = ps.length - longCount;
  const longPct = ps.length ? r2((longCount / ps.length) * 100) : null;
  return {
    traderId: id,
    source: identityOf(p),
    tags: p.tags,
    summary: {
      timeBasedPerformances: { "1D": windowPerf(id, "1D"), "7D": windowPerf(id, "7D"), "30D": windowPerf(id, "30D") },
      assetFocus: [...counts.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([assetId, n]) => ({ assetId, positionsCount: n, sharePercentage: r2((n / ps.length) * 100) })),
      directionBias: {
        label: longPct === null ? "neutral" : longPct >= 60 ? "long" : longPct <= 40 ? "short" : "neutral",
        longCount,
        shortCount,
        longPercentage: longPct,
        shortPercentage: longPct === null ? null : r2(100 - longPct),
      },
    },
  };
}

function page<T>(rows: T[], q: Query) {
  const limit = Math.min(200, Number(q.limit ?? 50) || 50);
  const start = Number(q.cursor ?? 0) || 0;
  const slice = rows.slice(start, start + limit);
  const hasMore = start + limit < rows.length;
  return { results: slice, meta: { hasMore, nextCursor: hasMore ? String(start + limit) : null, serverTime: new Date().toISOString() } };
}

function rankings(body: RankingsQueryBody) {
  const platforms = body.cohort?.sourcePlatforms;
  const cohort = SAMPLE_PROFILES.filter((p) => !platforms || platforms.includes(p.platform));
  const metric = body.metric;
  const minScored = body.minScoredPositions ?? 3;
  const dir = body.positions?.direction;
  const assets = body.positions?.assetIds;
  const filter = (p: (typeof SAMPLE_POSITIONS)[number]) => (!dir || p.direction === dir) && (!assets || assets.includes(p.assetId));
  const rows = cohort
    .map((p) => {
      if (metric.id === "position_count") {
        const n = SAMPLE_POSITIONS.filter((x) => x.traderId === p.id && filter(x)).length;
        return { traderId: p.id, value: n, sampled: n, scored: null, coverage: null };
      }
      const w = windowPerf(p.id, metric.horizon, filter);
      const scored = w.coverage?.scoredPositionsCount ?? 0;
      const value =
        metric.id === "mean_return_pct"
          ? w.averageReturnPercentage
          : metric.id === "median_return_pct"
            ? w.medianReturnPercentage
            : metric.id === "win_rate_pct"
              ? w.winRatePercentage
              : w.sharpeRatio;
      return { traderId: p.id, value, sampled: w.positionsCount, scored, coverage: w.coverage?.ratio ?? null };
    })
    .filter((r) => r.sampled > 0);
  const qualified = rows.filter((r) => r.value !== null && (metric.id === "position_count" || (r.scored ?? 0) >= minScored)) as {
    traderId: number;
    value: number;
    sampled: number;
    scored: number | null;
    coverage: number | null;
  }[];
  const asc = body.order === "asc";
  qualified.sort((a, b) => (asc ? a.value - b.value : b.value - a.value) || a.traderId - b.traderId);
  const limit = Math.min(50, body.limit ?? 20);
  const top = qualified.slice(0, limit).map((r, i) => ({ rank: i + 1, ...r }));
  const yearStart = new Date(Date.UTC(new Date(SAMPLE_NOW).getUTCFullYear(), 0, 1)).toISOString();
  const now = new Date().toISOString();
  return {
    context: {
      selection: { minScoredPositions: minScored, order: body.order ?? "desc" },
      time: { requested: body.positions?.openedAt ?? { gte: yearStart, lt: now }, applied: body.positions?.openedAt ?? { gte: yearStart, lt: now }, horizon: "horizon" in metric ? metric.horizon : undefined },
      completeness: { kind: "top_k" as const, complete: true, matchedTraders: cohort.length, sampledTraders: rows.length, qualifiedTraders: qualified.length, returned: top.length },
      freshness: { calculatedAt: now },
    },
    rows: top,
    included: body.include?.includes("traders")
      ? {
          traders: top.map((r) => {
            const p = SAMPLE_PROFILES.find((x) => x.id === r.traderId)!;
            return { id: p.id, name: p.name, slug: p.handle, avatarUrl: null, source: identityOf(p) };
          }),
          unavailableTraderIds: [],
        }
      : undefined,
  };
}

/** Assets referenced as "BTC" style refs resolve here; "ambiguous" demonstrates the 422 path. */
function resolveAssetRefs(refs: string): number[] {
  const out: number[] = [];
  for (const ref of refs.split(",").map((x) => x.trim().toLowerCase())) {
    if (ref === "ambiguous" || ref === "link-ambiguous") {
      throw new CentaurError({
        kind: "ambiguous_identifier",
        status: 422,
        code: "AMBIGUOUS_IDENTIFIER",
        message: "Asset reference matches more than one entity",
        candidates: [
          { id: 6, name: "Chainlink", slug: "crypto-link", assetClass: "crypto" },
          { id: 99, name: "Link Holdings", slug: "stocks-link", assetClass: "stocks" },
        ],
      });
    }
    const a = SAMPLE_ASSETS.find((x) => x.symbol.toLowerCase() === ref || x.slug === ref || x.name.toLowerCase() === ref);
    if (a) out.push(a.id);
  }
  return out;
}

function signalFailure(path: string): void {
  const mode = process.env.SAMPLE_SIGNAL_FAILURE;
  if (!mode) return;
  if (mode === "503" || (mode === "trending-503" && path.endsWith("trending")))
    throw new CentaurError({ kind: "signal_prices_unavailable", status: 503, code: "SIGNAL_PRICES_UNAVAILABLE", message: "Signal prices unavailable" });
  if (mode === "504" || (mode === "crowd-504" && path.endsWith("crowd-fade")))
    throw new CentaurError({ kind: "signal_timeout", status: 504, code: "SIGNAL_TIMEOUT", message: "Signal timeout" });
}

function netByAsset(traderFilter: (id: number) => boolean) {
  const m = new Map<number, { longs: number; shorts: number; traders: Set<number>; positions: number; rets: number[] }>();
  for (const o of SAMPLE_OPEN) {
    if (!traderFilter(o.traderId)) continue;
    const e = m.get(o.assetId) ?? { longs: 0, shorts: 0, traders: new Set<number>(), positions: 0, rets: [] };
    if (o.direction === "long") e.longs++;
    else e.shorts++;
    e.traders.add(o.traderId);
    e.positions++;
    if (o.currentReturnPercentage !== null) e.rets.push(o.currentReturnPercentage);
    m.set(o.assetId, e);
  }
  return m;
}

const quoteAt = () => new Date(SAMPLE_NOW - 7 * 60_000).toISOString();
const coverage = () => ({ requestedAssets: SAMPLE_ASSETS.length, availableAssets: SAMPLE_ASSETS.length - 1, insufficientHistoryAssets: 1, missingAssets: 0, failedAssets: 0 });

function handleGet(path: string, q: Query): unknown {
  if (path === "/traders") {
    // Mirrors the directory's case-insensitive match on name, slug, display name, handle and profile URL.
    const want = ids(q.traderIds);
    const term = typeof q.search === "string" ? q.search.trim().toLowerCase() : "";
    const rows = SAMPLE_PROFILES.filter((p) => {
      if (want && !want.includes(p.id)) return false;
      if (!term) return true;
      const src = identityOf(p);
      return [p.name, p.handle, src.displayName, src.handle, src.profileUrl].some((v) => typeof v === "string" && v.toLowerCase().includes(term));
    }).map((p) => ({ id: p.id, name: p.name, slug: p.handle, avatarUrl: null, source: identityOf(p) }));
    return page(rows, q);
  }
  if (path === "/traders/stats") {
    const list = ids(q.traderIds) ?? [];
    const results = list.map(traderStats).filter((x): x is TraderStats => x !== null);
    return {
      filtersApplied: { assetIds: [], sourcePlatforms: [], direction: null, appliedTimeRange: { startTime: (q.startTime as string) ?? null, endTime: null } },
      results,
      meta: { requestedTraderIds: list, missingTraderIds: list.filter((i) => !results.some((r) => r.traderId === i)), serverTime: new Date().toISOString() },
    };
  }
  if (path === "/positions" || path === "/positions/open" || path === "/events") {
    const t = ids(q.traderIds);
    let a = ids(q.assetIds);
    if (q.assetRefs) a = resolveAssetRefs(String(q.assetRefs));
    const src = path === "/positions" ? SAMPLE_POSITIONS : path === "/positions/open" ? SAMPLE_OPEN : SAMPLE_EVENTS;
    const timeOf = (x: unknown) => ("openAt" in (x as object) ? (x as { openAt: string }).openAt : (x as { timeOfEvent: string }).timeOfEvent);
    const rows = (src as unknown[])
      .filter((x) => {
        const r = x as { traderId: number; assetId: number };
        return (!t || t.includes(r.traderId)) && (!a || a.includes(r.assetId));
      })
      .sort((x, y) => timeOf(y).localeCompare(timeOf(x)));
    return page(rows, q);
  }
  if (path === "/messages") {
    const want = q.ids ? String(q.ids).split(",") : null;
    const t = ids(q.traderIds);
    const rows = SAMPLE_MESSAGES.filter((m) => (!want || want.includes(m.id)) && (!t || t.includes(m.traderId)));
    return page(rows, q);
  }
  if (path === "/assets") {
    const a = ids(q.assetIds);
    if (q.assetRefs) {
      const r = resolveAssetRefs(String(q.assetRefs));
      return page(SAMPLE_ASSETS.filter((x) => r.includes(x.id)).map(({ price: _p, ...rest }) => rest), q);
    }
    return page(SAMPLE_ASSETS.filter((x) => !a || a.includes(x.id)).map(({ price: _p, ...rest }) => rest), q);
  }
  if (path === "/theses") {
    const limit = Math.min(50, Number(q.limit ?? 20) || 20);
    return { theses: SAMPLE_THESES.slice(0, limit).map(({ backerItems: _b, ...t }) => t) };
  }
  const tm = path.match(/^\/theses\/(\d+)$/);
  if (tm) {
    const t = SAMPLE_THESES.find((x) => x.id === Number(tm[1]));
    if (!t) throw new CentaurError({ kind: "unknown", status: 404, code: "NOT_FOUND", message: "Thesis not found" });
    const { backerItems, ...thesis } = t;
    return { requestedId: t.id, thesisId: t.id, mergedFromId: null, thesis, backers: { items: backerItems, total: backerItems.length, returned: backerItems.length } };
  }
  if (path.startsWith("/signals/")) {
    signalFailure(path);
    const crowd = netByAsset(() => true);
    if (path === "/signals/crowd-fade") {
      const results = [...crowd.entries()]
        .map(([assetId, e]) => ({ assetId, e, net: e.longs - e.shorts }))
        .filter((x) => Math.abs(x.net) >= 2)
        .sort((x, y) => Math.abs(y.net) - Math.abs(x.net))
        .slice(0, 10)
        .map(({ assetId, e, net }) => {
          const a = SAMPLE_ASSETS.find((x) => x.id === assetId)!;
          return {
            assetId,
            direction: net > 0 ? "long" : "short",
            traderCount: e.traders.size,
            positionCount: e.positions,
            pricedEntries: e.positions,
            averageEntry: a.price,
            currentPrice: a.price,
            currentQuoteAt: quoteAt(),
            priceStatus: "available",
            openReturnPercent: e.rets.length ? r2(mean(e.rets)!) : null,
            net,
            fadeDirection: net > 0 ? "short" : "long",
          };
        });
      return { calculationAt: new Date().toISOString(), coverage: coverage(), parameters: { minAbsNet: 2, limit: 10 }, candidateGroups: crowd.size, results };
    }
    if (path === "/signals/smart-money") {
      const smartIds = new Set(SAMPLE_PROFILES.filter((p) => ["steady", "solid"].includes(p.archetype)).map((p) => p.id));
      const smart = netByAsset((id) => smartIds.has(id));
      const side = (e: { longs: number; shorts: number; positions: number; rets: number[] } | undefined, price: number) => {
        const longs = e?.longs ?? 0;
        const shorts = e?.shorts ?? 0;
        const n = longs + shorts;
        return {
          direction: longs >= shorts ? "long" : "short",
          longs,
          shorts,
          net: longs - shorts,
          eligibleCount: n,
          netPercent: n ? r2(((longs - shorts) / n) * 100) : null,
          averageEntry: price,
          currentPrice: price,
          currentQuoteAt: quoteAt(),
          priceStatus: "available",
          openReturnPercent: e && e.rets.length ? r2(mean(e.rets)!) : null,
        };
      };
      const results = [...crowd.keys()].slice(0, 10).map((assetId) => {
        const a = SAMPLE_ASSETS.find((x) => x.id === assetId)!;
        const s = side(smart.get(assetId), a.price);
        const c = side(crowd.get(assetId), a.price);
        return { assetId, gap: s.netPercent !== null && c.netPercent !== null ? r2(s.netPercent - c.netPercent) : null, smart: s, crowd: c };
      });
      return {
        calculationAt: new Date().toISOString(),
        coverage: coverage(),
        parameters: { limit: 10, minEvaluations: 10, minWinRatePercent: 55, sampleWindow: "YTD", evaluationWindow: "30D", minLeaderEvaluations: 5, leaderPercent: 20 },
        results,
      };
    }
    if (path === "/signals/trending") {
      const results = [...crowd.entries()].slice(0, 8).map(([assetId, e], i) => {
        const a = SAMPLE_ASSETS.find((x) => x.id === assetId)!;
        const net = e.longs - e.shorts;
        return {
          assetId,
          direction: net >= 0 ? "long" : "short",
          traderCount: e.traders.size,
          positionCount: e.positions,
          pricedEntries: e.positions,
          averageEntry: a.price,
          currentPrice: a.price,
          currentQuoteAt: quoteAt(),
          priceStatus: i === 7 ? "missing" : "available",
          openReturnPercent: i === 7 ? null : e.rets.length ? r2(mean(e.rets)!) : null,
          countBefore: Math.max(0, e.positions - 2),
          netNow: net,
          netBefore: net - (i % 3) - 1,
          delta: (i % 3) + 1,
        };
      });
      return { calculationAt: new Date().toISOString(), coverage: coverage(), parameters: { windowDays: 7, limit: 8 }, results };
    }
  }
  throw new CentaurError({ kind: "unknown", status: 404, code: "NOT_FOUND", message: `Sample transport has no route for ${path}` });
}

export const sampleTransport = {
  async get<T>(path: string, query?: Query): Promise<Envelope<T>> {
    return env(handleGet(path, query ?? {}) as T);
  },
  async post<T>(path: string, body: unknown): Promise<Envelope<T>> {
    if (path === "/traders/rankings/query") return env(rankings(body as RankingsQueryBody) as T);
    if (path === "/thesis-feedback")
      throw new CentaurError({ kind: "forbidden", status: 403, code: "SAMPLE_MODE", message: "Thesis feedback is disabled in sample mode" });
    throw new CentaurError({ kind: "unknown", status: 404, code: "NOT_FOUND", message: `Sample transport has no route for ${path}` });
  },
};

export { H as SAMPLE_HORIZONS };
