/**
 * Pegasus computations. Pure functions over Centaur rows, so every number on screen
 * can be traced to a rule here and tested. Nothing in this file calls the network.
 */

export type Dir = "long" | "short";
export type Horizon = "1D" | "7D" | "30D";
export const HORIZON_DAYS: Record<Horizon, number> = { "1D": 1, "7D": 7, "30D": 30 };
const DAY = 86_400_000;

export const r2 = (x: number) => Math.round(x * 100) / 100;

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

export function winRate(xs: number[]): number | null {
  return xs.length ? (xs.filter((x) => x > 0).length / xs.length) * 100 : null;
}

/* ------------------------------ Portfolio Check ------------------------------ */

export interface HoldingSide {
  longTraders: number;
  shortTraders: number;
}

export type Stance = "agree" | "against" | "split" | "quiet";

/**
 * How tracked traders sit against a holding you own (you are long it).
 * agree: more traders long than short, by at least 2 to 1.
 * against: more traders short than long, by at least 2 to 1.
 * split: both sides held, neither 2 to 1. quiet: nobody tracked holds it open.
 */
export function stance({ longTraders, shortTraders }: HoldingSide): Stance {
  if (longTraders + shortTraders === 0) return "quiet";
  if (longTraders >= 2 * Math.max(1, shortTraders) && longTraders > shortTraders) return "agree";
  if (shortTraders >= 2 * Math.max(1, longTraders) && shortTraders > longTraders) return "against";
  return "split";
}

export function portfolioLine(stances: Stance[]): string {
  const n = stances.length;
  const c = (s: Stance) => stances.filter((x) => x === s).length;
  const parts = [`Tracked traders lean your way on ${c("agree")} of ${n}`];
  if (c("against")) parts.push(`lean the other way on ${c("against")}`);
  if (c("split")) parts.push(`are split on ${c("split")}`);
  if (c("quiet")) parts.push(`hold nothing open on ${c("quiet")}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}.` : `${parts[0]}.`;
}

/** Cleans a typed portfolio: "nvda, $sol btc" -> ["NVDA", "SOL", "BTC"], at most 12, no repeats. */
export function parseHoldings(raw: string): string[] {
  const out: string[] = [];
  for (const t of raw.split(/[\s,;]+/)) {
    const s = t.replace(/^\$/, "").trim().toUpperCase();
    if (/^[A-Z0-9.\-]{1,15}$/.test(s) && !out.includes(s)) out.push(s);
  }
  return out.slice(0, 12);
}

/* ------------------------------ Copy Backtest ------------------------------ */

export interface Call {
  traderId: number;
  openAt: string;
  ret: number;
}

export interface CurvePoint {
  t: string;
  pnl: number;
}

export interface BacktestStats {
  calls: number;
  traders: number;
  winRatePct: number | null;
  medianPct: number | null;
  totalPnl: number;
  bestPct: number | null;
  worstPct: number | null;
  maxDrawdown: number;
}

/**
 * $100 into every call, held for the horizon, then closed. The curve is the running
 * total profit in dollars, in the order the calls were opened. Drawdown is the largest
 * fall from a running peak of that total.
 */
export function backtest(calls: Call[], stake = 100): { curve: CurvePoint[]; stats: BacktestStats } {
  const sorted = [...calls].sort((a, b) => a.openAt.localeCompare(b.openAt));
  let pnl = 0;
  let peak = 0;
  let dd = 0;
  const curve: CurvePoint[] = [];
  for (const c of sorted) {
    pnl += (stake * c.ret) / 100;
    peak = Math.max(peak, pnl);
    dd = Math.max(dd, peak - pnl);
    curve.push({ t: c.openAt, pnl: r2(pnl) });
  }
  const rets = sorted.map((c) => c.ret);
  const med = median(rets);
  const wr = winRate(rets);
  return {
    curve,
    stats: {
      calls: rets.length,
      traders: new Set(sorted.map((c) => c.traderId)).size,
      winRatePct: wr === null ? null : r2(wr),
      medianPct: med === null ? null : r2(med),
      totalPnl: r2(pnl),
      bestPct: rets.length ? r2(Math.max(...rets)) : null,
      worstPct: rets.length ? r2(Math.min(...rets)) : null,
      maxDrawdown: r2(dd),
    },
  };
}

/**
 * The two periods of an honest backtest. Traders are picked on the pick period only,
 * then their calls are measured in the test period that follows. Test calls must be old
 * enough that their horizon return is known.
 */
export function backtestPeriods(now: number, days: number, horizon: Horizon) {
  const testEnd = now - HORIZON_DAYS[horizon] * DAY;
  const testStart = testEnd - days * DAY;
  const pickEnd = testStart;
  const pickStart = pickEnd - days * DAY;
  const iso = (t: number) => new Date(t).toISOString();
  return { pickStart: iso(pickStart), pickEnd: iso(pickEnd), testStart: iso(testStart), testEnd: iso(testEnd) };
}

/** Keeps a curve light enough to draw: at most n points, always the first and last. */
export function thin<T>(xs: T[], n = 160): T[] {
  if (xs.length <= n) return xs;
  const step = (xs.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => xs[Math.round(i * step)]);
}

/* ------------------------------ Check This Post ------------------------------ */

export interface ParsedPost {
  platform: "X" | "TELEGRAM";
  handle: string;
  postId: string;
  /** From the X post id, which encodes its time. Null for Telegram. */
  postedAt: string | null;
  url: string;
}

const X_EPOCH = 1288834974657n;

export function parsePostUrl(input: string): ParsedPost | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^mobile\./, "").toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);
  if ((host === "x.com" || host === "twitter.com") && parts.length >= 3 && parts[1] === "status" && /^\d+$/.test(parts[2])) {
    const id = BigInt(parts[2]);
    const ms = Number((id >> 22n) + X_EPOCH);
    const plausible = ms > Date.UTC(2010, 0, 1) && ms < Date.now() + DAY;
    return { platform: "X", handle: parts[0].toLowerCase(), postId: parts[2], postedAt: plausible ? new Date(ms).toISOString() : null, url: `https://x.com/${parts[0]}/status/${parts[2]}` };
  }
  // Sample data links (sample mode only): example.com/sample/<platform>/<handle>/posts/<id>
  if (host === "example.com" && parts[0] === "sample" && parts.length >= 5 && parts[3] === "posts") {
    return { platform: parts[1] === "x" ? "X" : "TELEGRAM", handle: parts[2].toLowerCase(), postId: parts[4], postedAt: null, url: u.toString() };
  }
  if (host === "t.me" || host === "telegram.me") {
    const p = parts[0] === "s" ? parts.slice(1) : parts;
    if (p.length >= 2 && /^\d+$/.test(p[1])) return { platform: "TELEGRAM", handle: p[0].toLowerCase(), postId: p[1], postedAt: null, url: `https://t.me/${p[0]}/${p[1]}` };
  }
  return null;
}

/** True when a stored source url points at the same post as the pasted one. */
export function samePost(stored: string | null, post: ParsedPost): boolean {
  if (!stored) return false;
  const other = parsePostUrl(stored);
  return Boolean(other && other.platform === post.platform && other.postId === post.postId && other.handle === post.handle);
}

/* ------------------------------ Trader Wrapped ------------------------------ */

export interface WrappedCall {
  id: number;
  assetId: number;
  symbol: string;
  direction: Dir;
  openAt: string;
  closeAt: string | null;
  ret: number | null;
  horizon: Horizon | null;
}

export interface WrappedFacts {
  calls: number;
  assets: number;
  longSharePct: number | null;
  winRatePct: number | null;
  medianPct: number | null;
  favourite: { symbol: string; calls: number } | null;
  best: WrappedCall | null;
  worst: WrappedCall | null;
  longestStreak: number;
  longestHoldDays: number | null;
  longestHold: WrappedCall | null;
  busiestMonth: { month: string; calls: number } | null;
  persona: { name: string; rule: string };
}

/** The longest run of consecutive calls, in open order, that made money. */
export function longestWinStreak(calls: WrappedCall[]): number {
  let best = 0;
  let run = 0;
  for (const c of [...calls].filter((x) => x.ret !== null).sort((a, b) => a.openAt.localeCompare(b.openAt))) {
    run = (c.ret as number) > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

/** A label from fixed rules, checked in order. Stated next to the label on screen. */
export function persona(f: Omit<WrappedFacts, "persona">): { name: string; rule: string } {
  const favShare = f.favourite && f.calls ? f.favourite.calls / f.calls : 0;
  if (f.calls >= 60) return { name: "The Machine", rule: "60 or more calls this year" };
  if (f.winRatePct !== null && f.winRatePct >= 65 && f.calls >= 8) return { name: "The Sniper", rule: "won 65% or more of at least 8 scored calls" };
  if (favShare >= 0.5) return { name: "The Specialist", rule: "half or more of all calls on one asset" };
  if (f.longSharePct !== null && f.longSharePct <= 40) return { name: "The Contrarian", rule: "more than 60% of calls were shorts" };
  if (f.longestHoldDays !== null && f.longestHoldDays >= 60) return { name: "Diamond Hands", rule: "held one call 60 days or more" };
  if (f.longSharePct !== null && f.longSharePct >= 90) return { name: "The Permabull", rule: "90% or more of calls were longs" };
  return { name: "The Allrounder", rule: "no single habit stood out" };
}

export function wrappedFacts(calls: WrappedCall[], nowIso: string): WrappedFacts {
  const scored = calls.filter((c) => c.ret !== null);
  const rets = scored.map((c) => c.ret as number);
  const bySym = new Map<string, number>();
  for (const c of calls) bySym.set(c.symbol, (bySym.get(c.symbol) ?? 0) + 1);
  const fav = [...bySym.entries()].sort((a, b) => b[1] - a[1])[0];
  const byMonth = new Map<string, number>();
  for (const c of calls) byMonth.set(c.openAt.slice(0, 7), (byMonth.get(c.openAt.slice(0, 7)) ?? 0) + 1);
  const busy = [...byMonth.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const holdDays = (c: WrappedCall) => (Date.parse(c.closeAt ?? nowIso) - Date.parse(c.openAt)) / DAY;
  const longest = [...calls].sort((a, b) => holdDays(b) - holdDays(a))[0] ?? null;
  const sortedByRet = [...scored].sort((a, b) => (b.ret as number) - (a.ret as number));
  const wr = winRate(rets);
  const med = median(rets);
  const base = {
    calls: calls.length,
    assets: bySym.size,
    longSharePct: calls.length ? r2((calls.filter((c) => c.direction === "long").length / calls.length) * 100) : null,
    winRatePct: wr === null ? null : r2(wr),
    medianPct: med === null ? null : r2(med),
    favourite: fav ? { symbol: fav[0], calls: fav[1] } : null,
    best: sortedByRet[0] ?? null,
    worst: sortedByRet.length > 1 ? sortedByRet[sortedByRet.length - 1] : null,
    longestStreak: longestWinStreak(calls),
    longestHoldDays: longest ? Math.round(holdDays(longest)) : null,
    longestHold: longest,
    busiestMonth: busy ? { month: busy[0], calls: busy[1] } : null,
  };
  return { ...base, persona: persona(base) };
}

/* ------------------------------ Follow or Fade ------------------------------ */

/** Same shuffle for everyone on the same UTC day, so a round can be compared and shared. */
export function seededPick<T>(xs: T[], seedText: string, n: number): T[] {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rand = () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Round number: 14 Dec 2026 is round 1, then one round per UTC day. */
export function roundNumber(dayIso: string): number {
  return Math.floor((Date.parse(dayIso.slice(0, 10)) - Date.UTC(2026, 11, 13)) / DAY);
}

export function shareGrid(results: boolean[]): string {
  return results.map((r) => (r ? "\u{1F7E9}" : "\u{1F7E5}")).join("");
}

/* ------------------------------ Talk vs Trade ------------------------------ */

export interface View {
  traderId: number;
  assetId: number;
  direction: Dir;
  writtenAt: string;
}

export interface Opened {
  traderId: number;
  assetId: number;
  direction: Dir;
  openAt: string;
}

/**
 * A view "follows through" when the same trader opens a position on the same asset,
 * same side, within `days` after posting the view.
 */
export function followedThrough(v: View, opens: Opened[], days = 7): boolean {
  const t0 = Date.parse(v.writtenAt);
  return opens.some((o) => o.traderId === v.traderId && o.assetId === v.assetId && o.direction === v.direction && Date.parse(o.openAt) >= t0 && Date.parse(o.openAt) <= t0 + days * DAY);
}

export interface TalkRow {
  key: number;
  views: number;
  followed: number;
  trades: number;
  followPct: number | null;
}

export function talkTable(views: View[], opens: Opened[], by: "traderId" | "assetId", days = 7): TalkRow[] {
  const keys = new Set<number>([...views.map((v) => v[by]), ...opens.map((o) => o[by])]);
  return [...keys]
    .map((key) => {
      const vs = views.filter((v) => v[by] === key);
      const followed = vs.filter((v) => followedThrough(v, opens, days)).length;
      return { key, views: vs.length, followed, trades: opens.filter((o) => o[by] === key).length, followPct: vs.length ? r2((followed / vs.length) * 100) : null };
    })
    .filter((r) => r.views > 0)
    .sort((a, b) => b.views - a.views || a.key - b.key);
}

/* ------------------------------ Daily Recap ------------------------------ */

export interface RecapEvent {
  type: "open" | "close" | "increase" | "decrease";
  direction: Dir;
  traderId: number;
  assetId: number;
  symbol: string;
  name: string;
  at: string;
}

export interface RecapAsset {
  assetId: number;
  symbol: string;
  name: string;
  openLong: number;
  openShort: number;
  closes: number;
  traders: number;
}

/** Per asset: distinct traders who opened long, opened short or closed in the window. */
export function recapAssets(events: RecapEvent[]): RecapAsset[] {
  const m = new Map<number, { e: RecapEvent; long: Set<number>; short: Set<number>; close: Set<number>; all: Set<number> }>();
  for (const e of events) {
    const x = m.get(e.assetId) ?? { e, long: new Set<number>(), short: new Set<number>(), close: new Set<number>(), all: new Set<number>() };
    if (e.type === "open" || e.type === "increase") (e.direction === "long" ? x.long : x.short).add(e.traderId);
    if (e.type === "close" || e.type === "decrease") x.close.add(e.traderId);
    x.all.add(e.traderId);
    m.set(e.assetId, x);
  }
  return [...m.values()]
    .map(({ e, long, short, close, all }) => ({ assetId: e.assetId, symbol: e.symbol, name: e.name, openLong: long.size, openShort: short.size, closes: close.size, traders: all.size }))
    .sort((a, b) => b.traders - a.traders || b.openLong + b.openShort - (a.openLong + a.openShort) || a.symbol.localeCompare(b.symbol));
}
