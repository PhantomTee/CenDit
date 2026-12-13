import "server-only";
/**
 * Composes Centaur reads into audited views. All Centaur access goes through centaur().
 * Every number shown in the product is either a Centaur field or computed here by a stated rule.
 */
import { centaur, dataMode } from "@/lib/centaur/client";
import type {
  AssetsData,
  CrowdFadeData,
  EventsData,
  Horizon,
  MessagesData,
  OpenPosition,
  OpenPositionsData,
  PositionsData,
  RankingsQueryBody,
  RankingsQueryData,
  SmartMoneyData,
  SourcePlatform,
  ThesesListData,
  ThesisDetailData,
  TradeEvent,
  TraderStats,
  TraderDirectoryData,
  TraderStatsData,
  TrendingData,
} from "@/lib/centaur/types";
import { CentaurError } from "@/lib/centaur/errors";
import { cached, TTL, type Cached } from "@/lib/cache";
import { computeAudit, WINDOWS, type AuditInput, type EvidenceInput, type WindowKey } from "@/lib/audit/score";
import { buildVerdict, plainVerdict, reasonPhrase } from "@/lib/audit/verdict";
import { SEARCH_RESULT_LIMIT } from "@/lib/search";
import { buildPositionMap } from "@/lib/positionMap";
import { thesisStrength, type ThesisStatusKey } from "@/lib/audit/thesis";
import { safeUrl, sanitizeMessageText } from "@/lib/sanitize";
import type {
  AssetRef,
  AuditCardData,
  AuditedTrader,
  Freshness,
  LeaderboardData,
  LeaderboardRow,
  OpenRow,
  PositionMapData,
  PositionRow,
  ReceiptData,
  SignalBlock,
  SignalsData,
  ThesisDetail,
  ThesisSummary,
  TraderIdentity,
  TraderSearchData,
  TraderSearchResult,
} from "./types";

/* ------------------------------ Utilities ------------------------------ */

export function sampleStart(): string {
  const env = process.env.CENTAUR_SAMPLE_START?.trim();
  if (env && !Number.isNaN(Date.parse(env))) return new Date(env).toISOString();
  return new Date(Date.UTC(new Date().getUTCFullYear(), 0, 1)).toISOString();
}

export class Fresh {
  private parts: Cached<unknown>[] = [];
  constructor(private window: WindowKey | null) {}
  add<T>(c: Cached<T>): T {
    this.parts.push(c as Cached<unknown>);
    return c.value;
  }
  get(): Freshness {
    const oldest = this.parts.reduce<string | null>((o, p) => (!o || p.fetchedAt < o ? p.fetchedAt : o), null);
    const stale = this.parts.find((p) => p.stale);
    return {
      source: dataMode(),
      fetchedAt: oldest ?? new Date().toISOString(),
      stale: Boolean(stale),
      staleReason: stale?.staleReason ?? null,
      window: this.window,
      sampleStart: sampleStart(),
    };
  }
}

function chunk<T>(xs: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < xs.length; i += n) out.push(xs.slice(i, i + n));
  return out;
}

async function mapLimit<T, R>(xs: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(xs.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, xs.length) }, async () => {
    while (i < xs.length) {
      const idx = i++;
      out[idx] = await fn(xs[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

const keyIds = (ids: number[]) => [...new Set(ids)].sort((a, b) => a - b).join(",");

/* ------------------------------ Raw reads ------------------------------ */

async function assetsById(ids: number[]): Promise<Cached<Map<number, AssetRef>>> {
  const uniq = [...new Set(ids)].filter((x) => Number.isFinite(x));
  return cached(`assets:${keyIds(uniq)}`, TTL.assets, async () => {
    const m = new Map<number, AssetRef>();
    for (const part of chunk(uniq, 200)) {
      if (!part.length) continue;
      const res = await centaur().get<AssetsData>("/assets", { assetIds: part, limit: 200 });
      for (const a of res.data.results) m.set(a.id, { id: a.id, symbol: a.symbol, name: a.name });
    }
    return m;
  });
}

async function statsFor(ids: number[]): Promise<Cached<{ results: TraderStats[]; missing: number[] }>> {
  const start = sampleStart();
  return cached(`stats:${keyIds(ids)}:${start}`, TTL.stats, async () => {
    const results: TraderStats[] = [];
    const missing: number[] = [];
    for (const part of chunk([...new Set(ids)], 200)) {
      const res = await centaur().get<TraderStatsData>("/traders/stats", { traderIds: part, startTime: start });
      results.push(...res.data.results);
      missing.push(...res.data.meta.missingTraderIds);
    }
    return { results, missing };
  });
}

const EVENT_PAGE_LIMIT = 200;
const BATCH_EVENT_PAGES = 5;
const TRADER_EVENT_PAGES = 3;

async function readEvents(ids: number[], maxPages: number): Promise<{ events: TradeEvent[]; truncated: boolean }> {
  const events: TradeEvent[] = [];
  let cursor: string | undefined;
  let truncated = false;
  for (let p = 0; p < maxPages; p++) {
    const res = await centaur().get<EventsData>("/events", { traderIds: ids, startTime: sampleStart(), limit: EVENT_PAGE_LIMIT, cursor });
    events.push(...res.data.results);
    if (!res.data.meta.hasMore || !res.data.meta.nextCursor) {
      truncated = false;
      break;
    }
    cursor = res.data.meta.nextCursor;
    truncated = true;
  }
  return { events, truncated };
}

export function evidenceFromEvents(events: TradeEvent[]): EvidenceInput {
  const e: EvidenceInput = { total: 0, explicitWithSource: 0, assumed: 0, retrospective: 0, autoGenerated: 0, missingSource: 0 };
  for (const ev of events) {
    e.total++;
    if (ev.assumed) e.assumed++;
    if (ev.retrospective) e.retrospective++;
    if (ev.autoGenerated) e.autoGenerated++;
    if (!ev.messageId) e.missingSource++;
    if (!ev.assumed && !ev.retrospective && !ev.autoGenerated && ev.messageId) e.explicitWithSource++;
  }
  return e;
}

/** Evidence counts shared by leaderboard and receipt so both show the same score. */
type EvidenceEntry = { input: EvidenceInput; at: number; source: "batched" | "per_trader" };
const gEv = globalThis as unknown as { __centaurEvidence?: Map<number, EvidenceEntry> };
gEv.__centaurEvidence ??= new Map();
const evidenceStore = gEv.__centaurEvidence;
const EVIDENCE_STORE_TTL = TTL.stats;
function storedEvidence(id: number): EvidenceEntry | undefined {
  const e = evidenceStore.get(id);
  return e && Date.now() - e.at <= EVIDENCE_STORE_TTL ? e : undefined;
}

async function batchedEvidence(ids: number[]): Promise<Cached<Map<number, EvidenceInput>>> {
  return cached(`evidence:${keyIds(ids)}:${sampleStart()}`, TTL.events, async () => {
    const { events } = await readEvents(ids, BATCH_EVENT_PAGES);
    const by = new Map<number, TradeEvent[]>();
    for (const ev of events) by.set(ev.traderId, [...(by.get(ev.traderId) ?? []), ev]);
    const m = new Map<number, EvidenceInput>();
    for (const id of ids) {
      const input = evidenceFromEvents(by.get(id) ?? []);
      m.set(id, input);
      const prev = evidenceStore.get(id);
      // First count wins until it expires, so every screen scores a trader from the same events.
      if (!prev || Date.now() - prev.at > EVIDENCE_STORE_TTL) evidenceStore.set(id, { input, at: Date.now(), source: "batched" });
    }
    return m;
  });
}

/* ------------------------------ Audit ------------------------------ */

function identityFrom(s: TraderStats, fallbackName?: string): TraderIdentity {
  return {
    traderId: s.traderId,
    name: s.source?.displayName ?? fallbackName ?? s.source?.handle ?? `Trader ${s.traderId}`,
    handle: s.source?.handle ?? null,
    platform: s.source?.platform ?? null,
    avatarUrl: safeUrl(s.source?.avatarUrl),
    profileUrl: safeUrl(s.source?.profileUrl),
    audienceCount: s.source?.audienceCount ?? null,
    tags: s.tags.map((t) => t.name),
  };
}

export function toAuditInput(s: TraderStats, evidence: EvidenceInput | null, window: WindowKey): AuditInput {
  const tbp = s.summary.timeBasedPerformances;
  const windows = {} as AuditInput["windows"];
  for (const w of WINDOWS) {
    const p = tbp[w as Horizon];
    windows[w] = {
      medianReturnPct: p?.medianReturnPercentage ?? null,
      meanReturnPct: p?.averageReturnPercentage ?? null,
      winRatePct: p?.winRatePercentage ?? null,
      sharpe: p?.sharpeRatio ?? null,
      sampled: p?.coverage?.sampledPositionsCount ?? p?.positionsCount ?? null,
      scored: p?.coverage?.scoredPositionsCount ?? null,
      coverageRatio: p?.coverage?.ratio ?? null,
    };
  }
  const focus = s.summary.assetFocus ?? [];
  const db = s.summary.directionBias;
  return {
    window,
    windows,
    topAssetSharePct: focus.length ? focus[0].sharePercentage : null,
    distinctAssets: focus.length ? focus.length : null,
    longSharePct: db?.longPercentage ?? null,
    shortSharePct: db?.shortPercentage ?? null,
    evidence,
  };
}

function audited(s: TraderStats, evidence: EvidenceInput | null, window: WindowKey, assets: Map<number, AssetRef>, evidenceSource: AuditedTrader["evidenceSource"], name?: string): AuditedTrader {
  const input = toAuditInput(s, evidence, window);
  const audit = computeAudit(input);
  const top = s.summary.assetFocus?.[0];
  return {
    identity: identityFrom(s, name),
    input,
    audit,
    verdict: buildVerdict(audit, input),
    topAsset: top ? assets.get(top.assetId) ?? { id: top.assetId, symbol: `#${top.assetId}`, name: `Asset ${top.assetId}` } : null,
    directionLabel: s.summary.directionBias?.label ?? null,
    evidenceSource,
  };
}

/** Audit any set of traders: one stats read, one batched events read, one assets read. */
export async function auditTraders(ids: number[], window: WindowKey, fresh: Fresh, names?: Map<number, string>): Promise<{ traders: Map<number, AuditedTrader>; missing: number[] }> {
  const traders = new Map<number, AuditedTrader>();
  if (!ids.length) return { traders, missing: [] };
  const stats = fresh.add(await statsFor(ids));
  let evidence: Map<number, EvidenceInput> | null = null;
  try {
    evidence = fresh.add(await batchedEvidence(ids));
  } catch (e) {
    // Evidence is optional: without events.read the component scores at half and says why.
    if (!(e instanceof CentaurError) || e.kind === "rate_limited") throw e;
  }
  const assets = fresh.add(await assetsById(stats.results.map((s) => s.summary.assetFocus?.[0]?.assetId).filter((x): x is number => typeof x === "number")));
  for (const s of stats.results) {
    const stored = storedEvidence(s.traderId);
    const ev = stored?.input ?? evidence?.get(s.traderId) ?? null;
    traders.set(s.traderId, audited(s, ev, window, assets, stored?.source ?? (evidence ? "batched" : "none"), names?.get(s.traderId)));
  }
  return { traders, missing: stats.missing };
}

/* ------------------------------ Leaderboard ------------------------------ */

export async function getLeaderboard(window: WindowKey, platform: SourcePlatform | null): Promise<{ data: LeaderboardData; freshness: Freshness }> {
  const fresh = new Fresh(window);
  const body: RankingsQueryBody = {
    ...(platform ? { cohort: { sourcePlatforms: [platform] } } : {}),
    positions: { openedAt: { gte: sampleStart(), lt: new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000).toISOString() } },
    metric: { id: "mean_return_pct", horizon: window as Horizon },
    minScoredPositions: 3,
    order: "desc",
    limit: 50,
    include: ["traders"],
  };
  const ranking = fresh.add(
    await cached(`rankings:${window}:${platform ?? "all"}:${sampleStart()}`, TTL.rankings, async () => (await centaur().post<RankingsQueryData>("/traders/rankings/query", body)).data),
  );
  const names = new Map<number, string>((ranking.included?.traders ?? []).map((t) => [t.id, t.source?.displayName ?? t.name]));
  const ids = ranking.rows.map((r) => r.traderId);
  const { traders, missing } = await auditTraders(ids, window, fresh, names);

  const rows: LeaderboardRow[] = [];
  for (const r of ranking.rows) {
    const t = traders.get(r.traderId);
    if (!t) continue;
    rows.push({ ...t, headlineRank: r.rank, auditedRank: 0, headlineValue: r.value, rankingSampled: r.sampled, rankingScored: r.scored, rankingCoverage: r.coverage });
  }
  [...rows]
    .sort((a, b) => b.audit.score - a.audit.score || a.headlineRank - b.headlineRank)
    .forEach((row, i) => (row.auditedRank = i + 1));
  const assetMap = new Map<number, AssetRef>();
  rows.forEach((r) => r.topAsset && assetMap.set(r.topAsset.id, r.topAsset));
  return {
    data: {
      window,
      rows,
      completeness: ranking.context?.completeness
        ? {
            matchedTraders: ranking.context.completeness.matchedTraders,
            sampledTraders: ranking.context.completeness.sampledTraders,
            qualifiedTraders: ranking.context.completeness.qualifiedTraders,
            returned: ranking.context.completeness.returned,
          }
        : null,
      assets: [...assetMap.values()].sort((a, b) => a.symbol.localeCompare(b.symbol)),
      missingTraderIds: [...missing, ...(ranking.included?.unavailableTraderIds ?? [])],
    },
    freshness: fresh.get(),
  };
}

/* ------------------------------ Receipt ------------------------------ */

const POSITION_PAGES = 2;

async function traderStatsOrThrow(traderId: number, fresh: Fresh): Promise<TraderStats> {
  const stats = fresh.add(await statsFor([traderId]));
  const s = stats.results.find((x) => x.traderId === traderId);
  if (!s) throw new CentaurError({ kind: "unknown", status: 404, code: "TRADER_NOT_FOUND", message: "Trader not found or not accessible" });
  return s;
}

/**
 * One trader's events and evidence counts. Receipt and Audit Card both use this, and both defer to the
 * shared evidence store, so a trader gets the same score on every screen and on every shared card.
 */
async function traderEvidence(
  traderId: number,
  fresh: Fresh,
): Promise<{ events: TradeEvent[]; eventsTruncated: boolean; evidence: EvidenceInput | null; evidenceSource: AuditedTrader["evidenceSource"] }> {
  let events: TradeEvent[] = [];
  let eventsTruncated = false;
  let eventsOk = true;
  try {
    const ev = fresh.add(await cached(`events:${traderId}:${sampleStart()}`, TTL.events, () => readEvents([traderId], TRADER_EVENT_PAGES)));
    events = ev.events;
    eventsTruncated = ev.truncated;
  } catch (e) {
    if (!(e instanceof CentaurError) || e.kind === "rate_limited") throw e;
    eventsOk = false;
  }
  const stored = storedEvidence(traderId);
  let evidence: EvidenceInput | null = stored?.input ?? null;
  let evidenceSource: AuditedTrader["evidenceSource"] = stored?.source ?? "none";
  if (!stored && eventsOk) {
    evidence = evidenceFromEvents(events);
    evidenceSource = "per_trader";
    evidenceStore.set(traderId, { input: evidence, at: Date.now(), source: "per_trader" });
  }
  return { events, eventsTruncated, evidence, evidenceSource };
}

export async function getReceipt(traderId: number, window: WindowKey): Promise<{ data: ReceiptData; freshness: Freshness }> {
  const fresh = new Fresh(window);
  const start = sampleStart();
  const s = await traderStatsOrThrow(traderId, fresh);
  const { events, eventsTruncated, evidence, evidenceSource } = await traderEvidence(traderId, fresh);

  const positionsRes = fresh.add(
    await cached(`positions:${traderId}:${start}`, TTL.positions, async () => {
      const out: PositionsData["results"] = [];
      let cursor: string | undefined;
      let truncated = false;
      for (let p = 0; p < POSITION_PAGES; p++) {
        const res = await centaur().get<PositionsData>("/positions", { traderIds: [traderId], startTime: start, limit: 200, cursor });
        out.push(...res.data.results);
        if (!res.data.meta.hasMore || !res.data.meta.nextCursor) {
          truncated = false;
          break;
        }
        cursor = res.data.meta.nextCursor;
        truncated = true;
      }
      return { positions: out, truncated };
    }),
  );
  const open = fresh.add(
    await cached(`open:${traderId}`, TTL.positions, async () => (await centaur().get<OpenPositionsData>("/positions/open", { traderIds: [traderId], limit: 200 })).data.results),
  );

  const openEventByPos = new Map<number, TradeEvent>();
  for (const ev of events) if (ev.type === "open" && !openEventByPos.has(ev.positionId)) openEventByPos.set(ev.positionId, ev);
  const messageIds = [...new Set(positionsRes.positions.map((p) => openEventByPos.get(p.id)?.messageId).filter((x): x is string => Boolean(x)))].slice(0, 200);

  const messages = new Map<string, { url: string | null; text: string | null; writtenAt: string | null }>();
  if (messageIds.length) {
    try {
      const msgs = fresh.add(
        await cached(`messages:${messageIds.join(",")}`, TTL.positions, async () => {
          const out: MessagesData["results"] = [];
          for (const part of chunk(messageIds, 100)) out.push(...(await centaur().get<MessagesData>("/messages", { ids: part, limit: 200 })).data.results);
          return out;
        }),
      );
      for (const m of msgs) messages.set(m.id, { url: safeUrl(m.source.preview.url), text: sanitizeMessageText(m.source.preview.text), writtenAt: m.source.preview.writtenAt });
    } catch (e) {
      if (!(e instanceof CentaurError) || e.kind === "rate_limited") throw e;
    }
  }

  const assetIds = [...positionsRes.positions.map((p) => p.assetId), ...open.map((o) => o.assetId), ...s.summary.assetFocus.map((a) => a.assetId)];
  const assets = fresh.add(await assetsById(assetIds));
  const trader = audited(s, evidence, window, assets, evidenceSource);
  const openIds = new Set(open.map((o) => o.id));
  const openById = new Map(open.map((o) => [o.id, o]));

  const positions: PositionRow[] = positionsRes.positions.map((p) => {
    const ev = openEventByPos.get(p.id);
    const msg = ev?.messageId ? messages.get(ev.messageId) ?? null : null;
    const returns = {} as PositionRow["returns"];
    for (const w of WINDOWS) {
      const tb = p.timeBasedPerformances[w as Horizon];
      returns[w] = { status: tb?.status ?? "unavailable", value: tb?.status === "ready" ? tb.returnPercentage : null };
    }
    return {
      id: p.id,
      asset: assets.get(p.assetId) ?? null,
      direction: p.direction,
      openAt: p.openAt,
      openPrice: p.openPrice,
      openPriceStatus: p.openPriceStatus || null,
      quoteSymbol: p.quoteSymbol,
      returns,
      isOpen: openIds.has(p.id),
      currentReturnPct: openById.get(p.id)?.currentReturnPercentage ?? null,
      source: msg,
      openEventFlags: ev ? { assumed: ev.assumed, retrospective: ev.retrospective, autoGenerated: ev.autoGenerated } : null,
    };
  });

  const openPositions: OpenRow[] = open.map((o) => ({
    id: o.id,
    asset: assets.get(o.assetId) ?? null,
    direction: o.direction,
    openAt: o.openAt,
    openPrice: o.openPrice,
    currentPrice: o.currentPrice,
    currentReturnPct: o.currentReturnPercentage,
  }));

  // Theses this trader backs (from the cached theses read; never fatal).
  let theses: ReceiptData["theses"] = [];
  let thesesChecked = 0;
  try {
    const all = await thesesWithDetails(fresh);
    thesesChecked = all.length;
    theses = all
      .filter((t) => t.detail?.backers.items.some((b) => b.traderId === traderId))
      .map((t) => ({ id: t.thesis.id, title: t.thesis.title, status: t.thesis.status, asset: t.asset }));
  } catch {
    theses = [];
  }

  const tbp = s.summary.timeBasedPerformances;
  const windowsRaw = {} as ReceiptData["windowsRaw"];
  for (const w of WINDOWS) {
    const p = tbp[w as Horizon];
    windowsRaw[w] = {
      averageReturnPercentage: p?.averageReturnPercentage ?? null,
      medianReturnPercentage: p?.medianReturnPercentage ?? null,
      winRatePercentage: p?.winRatePercentage ?? null,
      sharpeRatio: p?.sharpeRatio ?? null,
      positionsCount: p?.positionsCount ?? 0,
      sampled: p?.coverage?.sampledPositionsCount ?? null,
      scored: p?.coverage?.scoredPositionsCount ?? null,
      ratio: p?.coverage?.ratio ?? null,
    };
  }
  const med = WINDOWS.map((w) => ({ w, m: windowsRaw[w].medianReturnPercentage, n: windowsRaw[w].scored ?? 0 })).filter((x) => x.m !== null && x.n >= 3);
  const pos = med.filter((x) => (x.m as number) > 0);
  const neg = med.filter((x) => (x.m as number) <= 0);
  const contradiction =
    pos.length && neg.length
      ? `Windows contradict: ${pos.map((x) => `${x.w} median +${x.m}%`).join(", ")} versus ${neg.map((x) => `${x.w} median ${x.m}%`).join(", ")}.`
      : null;

  return {
    data: {
      trader,
      windowsRaw,
      assetFocus: s.summary.assetFocus.map((a) => ({ asset: assets.get(a.assetId) ?? null, positionsCount: a.positionsCount, sharePercentage: a.sharePercentage })),
      direction: {
        longCount: s.summary.directionBias.longCount,
        shortCount: s.summary.directionBias.shortCount,
        longPercentage: s.summary.directionBias.longPercentage,
        shortPercentage: s.summary.directionBias.shortPercentage,
        label: s.summary.directionBias.label,
      },
      positions,
      positionsTruncated: positionsRes.truncated,
      openPositions,
      evidenceDetail: { counted: evidence?.total ?? 0, truncated: evidenceSource === "per_trader" ? eventsTruncated : false },
      theses,
      thesesChecked,
      contradiction,
    },
    freshness: fresh.get(),
  };
}

/* ------------------------------ Theses ------------------------------ */

const THESES_LIMIT = 30;

interface ThesisBundle {
  thesis: ThesesListData["theses"][number];
  detail: ThesisDetailData | null;
  asset: AssetRef | null;
}

async function thesesWithDetails(fresh: Fresh): Promise<ThesisBundle[]> {
  const list = fresh.add(await cached(`theses:list:${THESES_LIMIT}`, TTL.theses, async () => (await centaur().get<ThesesListData>("/theses", { limit: THESES_LIMIT })).data.theses));
  const assets = fresh.add(await assetsById(list.map((t) => t.assetId)));
  const details = await mapLimit(list, 4, async (t) => {
    try {
      return fresh.add(await cached(`thesis:${t.id}`, TTL.theses, async () => (await centaur().get<ThesisDetailData>(`/theses/${t.id}`, { backerLimit: 50, limit: 20 })).data));
    } catch (e) {
      if (e instanceof CentaurError && e.kind === "rate_limited") throw e;
      return null;
    }
  });
  return list.map((t, i) => ({ thesis: t, detail: details[i], asset: assets.get(t.assetId) ?? null }));
}

function summary(b: ThesisBundle): Omit<ThesisSummary, "strength"> {
  const t = b.detail?.thesis ?? b.thesis;
  return {
    id: t.id,
    title: t.title,
    statement: t.statement,
    asset: b.asset,
    side: t.side,
    status: t.status,
    importance: t.importance,
    mustBeTrue: t.mustBeTrue,
    wrongIf: t.wrongIf,
    backerCount: t.backerCount,
    lastSupportAt: t.lastSupportAt,
    category: t.category,
  };
}

export async function listTheses(window: WindowKey): Promise<{ data: ThesisSummary[]; freshness: Freshness }> {
  const fresh = new Fresh(window);
  const bundles = await thesesWithDetails(fresh);
  const backerIds = [...new Set(bundles.flatMap((b) => b.detail?.backers.items.map((x) => x.traderId) ?? []))];
  const { traders } = await auditTraders(backerIds, window, fresh);
  const data = bundles.map((b) => {
    const t = b.detail?.thesis ?? b.thesis;
    const strength = b.detail
      ? thesisStrength(
          b.detail.backers.items.map((x) => ({ score: traders.get(x.traderId)?.audit.score ?? null, band: traders.get(x.traderId)?.audit.band ?? null })),
          t.backerCount,
          t.status as ThesisStatusKey,
          t.importance,
        )
      : null;
    return { ...summary(b), strength };
  });
  return { data, freshness: fresh.get() };
}

export async function getThesis(id: number, window: WindowKey): Promise<{ data: ThesisDetail; freshness: Freshness }> {
  const fresh = new Fresh(window);
  const detail = fresh.add(await cached(`thesis:${id}`, TTL.theses, async () => (await centaur().get<ThesisDetailData>(`/theses/${id}`, { backerLimit: 50, limit: 20 })).data));
  const assets = fresh.add(await assetsById([detail.thesis.assetId]));
  const ids = detail.backers.items.map((b) => b.traderId);
  const { traders } = await auditTraders(ids, window, fresh);
  const backers = detail.backers.items.map((b) => ({
    traderId: b.traderId,
    name: traders.get(b.traderId)?.identity.name ?? b.traderName,
    weight: b.weight,
    score: traders.get(b.traderId)?.audit.score ?? null,
    band: traders.get(b.traderId)?.audit.band ?? null,
    lastSupportAt: b.lastSupportAt,
  }));
  const strength = thesisStrength(
    backers.map((b) => ({ score: b.score, band: b.band })),
    detail.thesis.backerCount,
    detail.thesis.status as ThesisStatusKey,
    detail.thesis.importance,
  );
  const base = summary({ thesis: detail.thesis, detail, asset: assets.get(detail.thesis.assetId) ?? null });
  return { data: { ...base, strength, backers, backersTotal: detail.backers.total }, freshness: fresh.get() };
}

export async function sendThesisFeedback(thesisId: number, rating: "up" | "down"): Promise<boolean> {
  const res = await centaur().post<{ recorded: boolean }>("/thesis-feedback", { thesisId, rating });
  return res.data.recorded === true;
}

/* ------------------------------ Signals ------------------------------ */

async function signal<T>(path: string, query: Record<string, number>): Promise<{ ok: true; data: T } | { ok: false; code: string; message: string }> {
  try {
    const c = await cached(`signal:${path}:${JSON.stringify(query)}`, TTL.signals, async () => (await centaur().get<T>(path, query)).data);
    return { ok: true, data: c.value };
  } catch (e) {
    if (e instanceof CentaurError) return { ok: false, code: e.code, message: e.publicMessage() };
    return { ok: false, code: "UNKNOWN", message: "Signal view failed" };
  }
}

export async function getSignals(): Promise<{ data: SignalsData; freshness: Freshness }> {
  const fresh = new Fresh(null);
  const [cf, sm, tr] = await Promise.all([
    signal<CrowdFadeData>("/signals/crowd-fade", { limit: 15 }),
    signal<SmartMoneyData>("/signals/smart-money", { limit: 15 }),
    signal<TrendingData>("/signals/trending", { windowDays: 7, limit: 10 }),
  ]);

  // What audited, passing traders hold now: 30D leaderboard passers, their open positions.
  let passerNet = new Map<number, { net: number; traders: Set<number> }>();
  let passers = { count: 0, window: "30D" as WindowKey, positionsRead: 0, ok: true, message: null as string | null };
  try {
    const lb = await getLeaderboard("30D", null);
    const ids = lb.data.rows.filter((r) => r.audit.band === "Pass").map((r) => r.identity.traderId);
    passers.count = ids.length;
    if (ids.length) {
      const open = fresh.add(
        await cached(`open:passers:${keyIds(ids)}`, TTL.positions, async () => (await centaur().get<OpenPositionsData>("/positions/open", { traderIds: ids, limit: 200 })).data.results),
      );
      passers.positionsRead = open.length;
      passerNet = new Map();
      for (const o of open) {
        const e = passerNet.get(o.assetId) ?? { net: 0, traders: new Set<number>() };
        e.net += o.direction === "long" ? 1 : -1;
        e.traders.add(o.traderId);
        passerNet.set(o.assetId, e);
      }
    }
  } catch (e) {
    passers = { ...passers, ok: false, message: e instanceof CentaurError ? e.publicMessage() : "Could not read audited traders" };
  }

  const assetIds = [
    ...(cf.ok ? cf.data.results.map((r) => r.assetId) : []),
    ...(sm.ok ? sm.data.results.map((r) => r.assetId) : []),
    ...(tr.ok ? tr.data.results.map((r) => r.assetId) : []),
  ];
  let assets = new Map<number, AssetRef>();
  try {
    assets = fresh.add(await assetsById(assetIds));
  } catch {
    /* asset labels are optional; ids are shown instead */
  }
  const aud = (assetId: number) => {
    const e = passerNet.get(assetId);
    return e ? { net: e.net, traders: e.traders.size } : null;
  };
  const disagree = (crowdDir: string, assetId: number): boolean | null => {
    const a = aud(assetId);
    if (!a || a.net === 0) return null;
    return (a.net > 0 ? "long" : "short") !== crowdDir;
  };
  const block = <T, R>(r: { ok: true; data: T & { calculationAt: string; results: R[] } } | { ok: false; code: string; message: string }, map: (x: R) => unknown): SignalBlock<never> =>
    (r.ok
      ? { ok: true, code: null, message: null, calculationAt: r.data.calculationAt, rows: r.data.results.map(map) }
      : { ok: false, code: r.code, message: r.message, calculationAt: null, rows: [] }) as SignalBlock<never>;

  const data: SignalsData = {
    crowdFade: block(cf, (x: CrowdFadeData["results"][number]) => ({
      asset: assets.get(x.assetId) ?? { id: x.assetId, symbol: `#${x.assetId}`, name: `Asset ${x.assetId}` },
      direction: x.direction,
      net: x.net,
      traderCount: x.traderCount,
      openReturnPercent: x.openReturnPercent,
      currentQuoteAt: x.currentQuoteAt,
      priceStatus: x.priceStatus,
      fadeDirection: x.fadeDirection,
      audited: aud(x.assetId),
      disagree: disagree(x.direction, x.assetId),
    })),
    smartMoney: block(sm, (x: SmartMoneyData["results"][number]) => ({
      asset: assets.get(x.assetId) ?? { id: x.assetId, symbol: `#${x.assetId}`, name: `Asset ${x.assetId}` },
      gap: x.gap,
      smartDirection: x.smart.direction,
      smartNetPercent: x.smart.netPercent,
      crowdDirection: x.crowd.direction,
      crowdNetPercent: x.crowd.netPercent,
      currentQuoteAt: x.crowd.currentQuoteAt ?? x.smart.currentQuoteAt,
      priceStatus: x.crowd.priceStatus,
      audited: aud(x.assetId),
      disagree: disagree(x.crowd.direction, x.assetId),
    })),
    trending: block(tr, (x: TrendingData["results"][number]) => ({
      asset: assets.get(x.assetId) ?? { id: x.assetId, symbol: `#${x.assetId}`, name: `Asset ${x.assetId}` },
      direction: x.direction,
      traderCount: x.traderCount,
      delta: x.delta,
      openReturnPercent: x.openReturnPercent,
      currentQuoteAt: x.currentQuoteAt,
      priceStatus: x.priceStatus,
    })),
    auditedPassers: passers,
  };
  return { data, freshness: fresh.get() };
}

/* ------------------------------ Trader search ------------------------------ */

/** Centaur trader directory search (GET /v2/traders?search=). `query` must already be cleaned by normaliseSearch. */
export async function searchTraders(query: string): Promise<{ data: TraderSearchData; freshness: Freshness }> {
  const fresh = new Fresh(null);
  const dir = fresh.add(
    await cached(`directory:${query.toLowerCase()}`, TTL.assets, async () => (await centaur().get<TraderDirectoryData>("/traders", { search: query, limit: SEARCH_RESULT_LIMIT })).data),
  );
  const results: TraderSearchResult[] = dir.results.map((t) => ({
    traderId: t.id,
    name: t.source?.displayName ?? t.name,
    handle: t.source?.handle ?? null,
    platform: t.source?.platform ?? null,
    avatarUrl: safeUrl(t.source?.avatarUrl ?? t.avatarUrl),
  }));
  return { data: { query, results, hasMore: dir.meta.hasMore }, freshness: fresh.get() };
}

/* ------------------------------ Audit Card ------------------------------ */

/**
 * Data for the shareable Audit Card. When the trader is on the current leaderboard the card reuses that row,
 * so the card, the table and the receipt show one score. Otherwise it audits the trader the same way the receipt does.
 */
export async function getAuditCard(traderId: number, window: WindowKey): Promise<{ data: AuditCardData; freshness: Freshness }> {
  const fresh = new Fresh(window);
  let row: LeaderboardRow | undefined;
  let rankedCount: number | null = null;
  try {
    const lb = await getLeaderboard(window, null);
    row = lb.data.rows.find((r) => r.identity.traderId === traderId);
    rankedCount = lb.data.rows.length;
  } catch {
    // Ranks are context only. The card still renders from the trader's own reads below.
  }

  let trader: AuditedTrader;
  if (row) {
    trader = row;
  } else {
    const s = await traderStatsOrThrow(traderId, fresh);
    const { evidence, evidenceSource } = await traderEvidence(traderId, fresh);
    const top = s.summary.assetFocus?.[0]?.assetId;
    const assets = typeof top === "number" ? fresh.add(await assetsById([top])) : new Map<number, AssetRef>();
    trader = audited(s, evidence, window, assets, evidenceSource);
  }

  const w = trader.input.windows[window];
  return {
    data: {
      traderId,
      name: trader.identity.name,
      handle: trader.identity.handle,
      platform: trader.identity.platform,
      window,
      score: trader.audit.score,
      band: trader.audit.band,
      plain: plainVerdict(trader.audit, trader.input),
      reasons: trader.verdict.reasons.slice(0, 3).map((c) => reasonPhrase(c, trader.input)),
      scored: w.scored,
      sampled: w.sampled,
      coverageRatio: w.coverageRatio,
      headlineRank: row?.headlineRank ?? null,
      auditedRank: row?.auditedRank ?? null,
      rankedCount: row ? rankedCount : null,
    },
    freshness: fresh.get(),
  };
}

/* ------------------------------ Position map ------------------------------ */

const MAP_PAGES = 3;

/** Open positions for a set of traders, up to MAP_PAGES pages of 200. Says when Centaur had more. */
async function openPositionsFor(ids: number[]): Promise<Cached<{ rows: OpenPosition[]; truncated: boolean }>> {
  return cached(`open:map:${keyIds(ids)}`, TTL.positions, async () => {
    const rows: OpenPosition[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < MAP_PAGES; page++) {
      const q: Record<string, string | number | number[]> = { traderIds: ids, limit: 200 };
      if (cursor) q.cursor = cursor;
      const res = await centaur().get<OpenPositionsData>("/positions/open", q);
      rows.push(...res.data.results);
      cursor = res.data.meta.hasMore ? res.data.meta.nextCursor : null;
      if (!cursor) return { rows, truncated: false };
    }
    return { rows, truncated: true };
  });
}

/**
 * The Position Map: the current top-50 leaderboard traders as bubbles, the assets they hold open as bubbles,
 * and a line for each trader's open positions on an asset. Uses the cached leaderboard plus GET /v2/positions/open.
 */
export async function getPositionMap(window: WindowKey): Promise<{ data: PositionMapData; freshness: Freshness }> {
  const fresh = new Fresh(window);
  const lb = await getLeaderboard(window, null);
  const rows = lb.data.rows;
  const ids = rows.map((r) => r.identity.traderId);
  const open = ids.length ? fresh.add(await openPositionsFor(ids)) : { rows: [], truncated: false };
  let refs = new Map<number, AssetRef>();
  try {
    refs = fresh.add(await assetsById(open.rows.map((o) => o.assetId)));
  } catch {
    /* symbols are labels only; ids are shown instead */
  }
  const built = buildPositionMap(
    rows.map((r) => ({
      traderId: r.identity.traderId,
      name: r.identity.name,
      handle: r.identity.handle,
      platform: r.identity.platform,
      avatarUrl: r.identity.avatarUrl,
      score: r.audit.score,
      band: r.audit.band,
      headlineRank: r.headlineRank,
      auditedRank: r.auditedRank,
      scored: r.input.windows[window].scored,
      audienceCount: r.identity.audienceCount,
      plain: plainVerdict(r.audit, r.input),
    })),
    open.rows,
    refs,
  );
  const merged = fresh.get();
  const lbFresh = lb.freshness;
  return {
    data: { window, ...built, positionsRead: open.rows.length, truncated: open.truncated },
    freshness: {
      ...merged,
      fetchedAt: lbFresh.fetchedAt < merged.fetchedAt ? lbFresh.fetchedAt : merged.fetchedAt,
      stale: merged.stale || lbFresh.stale,
      staleReason: merged.staleReason ?? lbFresh.staleReason,
    },
  };
}

/** Resolve a free-text asset reference; surfaces 422 AMBIGUOUS_IDENTIFIER as a typed error. */
export async function resolveAsset(ref: string): Promise<AssetRef[]> {
  const res = await centaur().get<AssetsData>("/assets", { assetRefs: ref, limit: 20 });
  return res.data.results.map((a) => ({ id: a.id, symbol: a.symbol, name: a.name }));
}
