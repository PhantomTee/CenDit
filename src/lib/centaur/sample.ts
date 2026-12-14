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

/* ------------------------------ Pegasus reads ------------------------------ */

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString();
const timeRange = (q: Query, defaultDays: number) => ({
  st: q.startTime ? Date.parse(String(q.startTime)) : SAMPLE_NOW - defaultDays * DAY,
  et: q.endTime ? Date.parse(String(q.endTime)) : Date.now(),
});
const assetSummary = (id: number) => {
  const a = SAMPLE_ASSETS.find((x) => x.id === id);
  return { id, name: a?.name ?? "Unknown", symbol: a?.symbol ?? "?", slug: a?.slug ?? null, logoUrl: null };
};
const assetFilter = (q: Query): number[] | null => (q.assetRefs ? resolveAssetRefs(String(q.assetRefs)) : ids(q.assetIds));

function assetReads(path: string, q: Query) {
  const asked = ids(q.assetIds) ?? [];
  const refs = q.assetRefs ? String(q.assetRefs).split(",").map((x) => x.trim()).filter(Boolean) : [];
  const missingAssetRefs: string[] = [];
  const all = [...asked];
  for (const r of refs) {
    const hit = resolveAssetRefs(r);
    if (hit.length) all.push(...hit);
    else missingAssetRefs.push(r);
  }
  const want = [...new Set(all)];
  const known = want.filter((id) => SAMPLE_ASSETS.some((a) => a.id === id));
  const meta = { requestedAssetIds: asked, missingAssetIds: want.filter((id) => !known.includes(id)), requestedAssetRefs: refs, missingAssetRefs, serverTime: iso(Date.now()) };
  const pct = (a: number, t: number) => (t ? r2((a / t) * 100) : null);
  const results = known.map((assetId) => {
    const open = SAMPLE_OPEN.filter((o) => o.assetId === assetId);
    const longs = open.filter((o) => o.direction === "long");
    const shorts = open.filter((o) => o.direction === "short");
    const lt = [...new Set(longs.map((o) => o.traderId))];
    const stt = [...new Set(shorts.map((o) => o.traderId))];
    if (path === "/assets/positioning") {
      return {
        assetId,
        openLongPositionsCount: longs.length,
        openShortPositionsCount: shorts.length,
        totalOpenPositionsCount: open.length,
        distinctHoldersCount: new Set(open.map((o) => o.traderId)).size,
        longPercentage: pct(longs.length, open.length),
        shortPercentage: pct(shorts.length, open.length),
        dataComputedAt: iso(SAMPLE_NOW),
      };
    }
    const label = lt.length > stt.length ? "long" : stt.length > lt.length ? "short" : "neutral";
    return {
      assetId,
      summary: {
        marketPositioning: { label, longCount: lt.length, shortCount: stt.length, longPercentage: pct(lt.length, lt.length + stt.length), shortPercentage: pct(stt.length, lt.length + stt.length) },
        topTraderIds: { long: lt.slice(0, 5), short: stt.slice(0, 5) },
      },
    };
  });
  if (path === "/assets/positioning") return { results, meta };
  return { filtersApplied: { traderIds: [], direction: null, appliedTimeRange: { startTime: null, endTime: null } }, results, meta };
}

function rankingsGet(q: Query) {
  const metric = String(q.metric ?? "win_rate");
  const w = (["1D", "7D", "30D"].includes(String(q.timeBasedPerformanceWindow)) ? q.timeBasedPerformanceWindow : "30D") as Horizon;
  const assets = assetFilter(q);
  const { st, et } = timeRange(q, 365);
  const minP = q.minPositions === undefined || q.minPositions === null ? 3 : Number(q.minPositions);
  const dir = q.direction ? String(q.direction) : null;
  const activity = metric === "position_count" || metric === "event_count";
  const rows = SAMPLE_PROFILES.map((p) => {
    const ps = SAMPLE_POSITIONS.filter((x) => {
      const t = Date.parse(x.openAt);
      return x.traderId === p.id && t >= st && t <= et && (!assets || assets.includes(x.assetId)) && (!dir || x.direction === dir);
    });
    const rets = ps.map((x) => x.timeBasedPerformances[w]).filter((r) => r?.status === "ready" && r.returnPercentage !== null).map((r) => r!.returnPercentage as number);
    const m = mean(rets);
    const s = sd(rets);
    const perf = {
      window: w,
      averageReturnPercentage: m === null ? null : r2(m),
      medianReturnPercentage: median(rets) === null ? null : r2(median(rets)!),
      winRatePercentage: rets.length ? r2((rets.filter((x) => x > 0).length / rets.length) * 100) : null,
      sharpeRatio: m !== null && s ? r2(m / s) : null,
      positionsCount: ps.length,
      coverage: { sampledPositionsCount: ps.length, scoredPositionsCount: rets.length, ratio: ps.length ? r2(rets.length / ps.length) : 0 },
    };
    const longCount = ps.filter((x) => x.direction === "long").length;
    const value: Record<string, number | null> = {
      position_count: ps.length,
      event_count: SAMPLE_EVENTS.filter((e) => ps.some((x) => x.id === e.positionId)).length,
      win_rate: perf.winRatePercentage,
      avg_return: perf.averageReturnPercentage,
      median_return: perf.medianReturnPercentage,
      sharpe_ratio: perf.sharpeRatio,
    };
    return {
      traderId: p.id,
      rank: 0,
      metricValue: value[metric] ?? null,
      eventCount: value.event_count as number,
      positionCount: ps.length,
      directionBias: {
        label: longCount * 2 > ps.length ? "long" : longCount * 2 < ps.length ? "short" : "neutral",
        longCount,
        shortCount: ps.length - longCount,
        longPercentage: ps.length ? r2((longCount / ps.length) * 100) : null,
        shortPercentage: ps.length ? r2(((ps.length - longCount) / ps.length) * 100) : null,
      },
      timeBasedPerformance: perf,
      scored: rets.length,
    };
  }).filter((r) => (activity ? r.positionCount > 0 : r.scored >= minP && r.metricValue !== null));
  rows.sort((a, b) => (b.metricValue ?? -Infinity) - (a.metricValue ?? -Infinity));
  const limit = Math.min(50, Number(q.limit ?? 10) || 10);
  const results = rows.slice(0, limit).map(({ scored: _s, ...r }, i) => ({ ...r, rank: i + 1 }));
  return {
    filtersApplied: { metric, assetIds: assets ?? [], direction: dir, timeBasedPerformanceWindow: w, minPositions: minP, windowEvaluability: null, appliedTimeRange: { startTime: iso(st), endTime: iso(et) } },
    results,
    meta: { totalCandidates: rows.length, serverTime: iso(Date.now()) },
  };
}

/** Sample trade views: opinions with no position. Some lead to a trade within days, most do not. */
const SAMPLE_VIEWS: { id: number; direction: "long" | "short"; traderId: number; assetId: number; messageId: string; writtenAt: string }[] = (() => {
  let a = 77;
  const rand = () => ((a = (a * 1103515245 + 12345) >>> 0) / 2 ** 32);
  const out: (typeof SAMPLE_VIEWS)[number][] = [];
  let id = 300_000;
  for (const p of SAMPLE_PROFILES) {
    const traded = [...new Set(SAMPLE_POSITIONS.filter((x) => x.traderId === p.id).map((x) => x.assetId))];
    const n = 3 + Math.floor(rand() * 14);
    for (let k = 0; k < n; k++) {
      const onTraded = traded.length && rand() < 0.45;
      const assetId = onTraded ? traded[Math.floor(rand() * traded.length)] : SAMPLE_ASSETS[Math.floor(rand() * SAMPLE_ASSETS.length)].id;
      out.push({ id: ++id, direction: rand() < 0.7 ? "long" : "short", traderId: p.id, assetId, messageId: `sample-view-${id}`, writtenAt: iso(SAMPLE_NOW - Math.floor(rand() * 58 * DAY) - 3_600_000) });
    }
  }
  return out.sort((x, y) => y.writtenAt.localeCompare(x.writtenAt));
})();

function viewsIn(q: Query) {
  const t = ids(q.traderIds);
  const a = assetFilter(q);
  const { st, et } = timeRange(q, 90);
  return SAMPLE_VIEWS.filter((v) => {
    const w = Date.parse(v.writtenAt);
    return w >= st && w <= et && (!t || t.includes(v.traderId)) && (!a || a.includes(v.assetId)) && (!q.directions || String(q.directions).includes(v.direction));
  });
}

function feed(q: Query) {
  const t = ids(q.traderIds);
  const a = assetFilter(q);
  const { st, et } = timeRange(q, 7);
  const kinds = String(q.kinds ?? "trade");
  const groups = new Map<string, { msg: (typeof SAMPLE_MESSAGES)[number]; events: typeof SAMPLE_EVENTS }>();
  if (kinds.includes("trade")) {
    for (const e of SAMPLE_EVENTS) {
      if (!e.messageId) continue;
      const time = Date.parse(e.timeOfEvent);
      if (time < Math.max(st, Date.now() - 7 * DAY) || time > et || (t && !t.includes(e.traderId)) || (a && !a.includes(e.assetId))) continue;
      const msg = SAMPLE_MESSAGES.find((m) => m.id === e.messageId);
      if (!msg) continue;
      const g = groups.get(msg.id) ?? { msg, events: [] };
      g.events.push(e);
      groups.set(msg.id, g);
    }
  }
  const prof = (id: number) => SAMPLE_PROFILES.find((p) => p.id === id)!;
  const rows = [...groups.values()].map(({ msg, events }) => ({
    id: msg.id,
    writtenAt: msg.source.preview.writtenAt,
    source: { platform: msg.source.platform, url: msg.source.preview.url, text: msg.source.preview.text, attachments: [], identity: msg.source.identity, x: null },
    trader: { id: msg.traderId, name: prof(msg.traderId).name, slug: prof(msg.traderId).handle, avatarUrl: null },
    events: events.map((e) => ({ ...e, priceInstrumentId: null, asset: assetSummary(e.assetId) })),
    views: [] as unknown[],
  }));
  rows.sort((x, y) => y.writtenAt.localeCompare(x.writtenAt));
  const p = page(rows, q);
  return { ...p, meta: { ...p.meta, appliedTimeRange: { startTime: iso(st), endTime: iso(et) }, dataComputedAt: iso(SAMPLE_NOW) } };
}

function activity(q: Query) {
  const t = ids(q.traderIds);
  const { st, et } = timeRange(q, 30);
  const inRange = (s: string) => Date.parse(s) >= st && Date.parse(s) <= et;
  const traders = t ?? SAMPLE_PROFILES.map((p) => p.id);
  const results = traders.map((traderId) => {
    const msgs = SAMPLE_MESSAGES.filter((m) => m.traderId === traderId && inRange(m.source.preview.writtenAt));
    const evs = SAMPLE_EVENTS.filter((e) => e.traderId === traderId && inRange(e.timeOfEvent));
    const buckets = new Map<string, { start: string; end: string; messageCount: number; eventCount: number }>();
    const bump = (when: string, k: "messageCount" | "eventCount") => {
      const day = when.slice(0, 10);
      const b = buckets.get(day) ?? { start: `${day}T00:00:00.000Z`, end: `${day}T23:59:59.999Z`, messageCount: 0, eventCount: 0 };
      b[k]++;
      buckets.set(day, b);
    };
    msgs.forEach((m) => bump(m.source.preview.writtenAt, "messageCount"));
    evs.forEach((e) => bump(e.timeOfEvent, "eventCount"));
    return { traderId, messageCount: msgs.length, eventCount: evs.length, buckets: [...buckets.values()].sort((x, y) => x.start.localeCompare(y.start)) };
  }).filter((r) => r.messageCount + r.eventCount > 0);
  results.sort((x, y) => y.messageCount + y.eventCount - (x.messageCount + x.eventCount));
  return {
    filtersApplied: { groupBy: "trader", interval: "day", eventTypes: [], traderIds: t ?? [], appliedTimeRange: { startTime: iso(st), endTime: iso(et) } },
    results: results.slice(0, Math.min(50, Number(q.limit ?? 10) || 10)),
    meta: { totalMessages: results.reduce((s, r) => s + r.messageCount, 0), totalEvents: results.reduce((s, r) => s + r.eventCount, 0), serverTime: iso(Date.now()) },
  };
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
        const r = x as { id: number; traderId: number; assetId: number; direction: string; type?: string; positionId?: number };
        const when = Date.parse(timeOf(x));
        const posIds = ids(q.positionIds);
        if (q.startTime && when < Date.parse(String(q.startTime))) return false;
        if (q.endTime && when > Date.parse(String(q.endTime))) return false;
        if (posIds && !posIds.includes(path === "/events" ? (r.positionId as number) : r.id)) return false;
        if (q.types && path === "/events" && !String(q.types).split(",").includes(r.type as string)) return false;
        if (q.directions && !String(q.directions).split(",").includes(r.direction)) return false;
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
  if (path === "/assets/positioning" || path === "/assets/stats") return assetReads(path, q);
  if (path === "/traders/rankings") return rankingsGet(q);
  if (path === "/feed") return feed(q);
  if (path === "/views") return page(viewsIn(q), q);
  if (path === "/activity-summaries") return activity(q);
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
