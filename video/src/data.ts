import { staticFile } from "remotion";

/** Everything the film says, read from the live capture in capture/out/data.json. */
export type Film = {
  capturedAt: string;
  live: boolean;
  holdings: { symbol: string; long: number; short: number }[];
  portfolioLine: string;
  backtest: {
    top: number;
    picked: { calls: number; pnl: number; win: number };
    active: { calls: number; pnl: number; win: number };
    pickedCurve: number[];
    activeCurve: number[];
  };
  check: { trader: string; platform: string; text: string; trades: { type: string; direction: string; symbol: string; r7: number | null }[] };
  wrapped: { name: string; persona: string; calls: number; win: number; best: { symbol: string; ret: number; direction: string } };
  play: { symbol: string; direction: string; ret: number }[];
  recap: { events: number; traders: number; longShare: number };
  talk: { views: number; followed: number; pct: number };
};

type Stats = { calls: number; totalPnl: number; winRatePct: number };
const stats = (s: Stats) => ({ calls: s.calls, pnl: s.totalPnl, win: s.winRatePct });

export async function loadFilm(): Promise<Film> {
  const raw = await fetch(staticFile("data.json")).then((r) => r.json());
  const b = raw.backtest.data;
  const c = raw.check.data;
  const w = raw.wrapped.data;
  const t = raw.talk.data;
  return {
    capturedAt: raw.capturedAt,
    live: raw.recap.freshness?.source === "live",
    holdings: raw.portfolio.data.holdings.map((h: { asset: { symbol: string }; longTraders: number; shortTraders: number }) => ({
      symbol: h.asset.symbol,
      long: h.longTraders,
      short: h.shortTraders,
    })),
    portfolioLine: raw.portfolio.data.summary,
    backtest: {
      top: b.params.top,
      picked: stats(b.cohort.stats),
      active: stats(b.rest.stats),
      pickedCurve: b.cohort.curve.map((p: { pnl: number }) => p.pnl),
      activeCurve: b.rest.curve.map((p: { pnl: number }) => p.pnl),
    },
    check: {
      trader: c.trader.name,
      platform: String(c.platform).toLowerCase() === "telegram" ? "Telegram" : "X",
      text: c.message.text,
      trades: c.trades.map((x: { type: string; direction: string; asset: { symbol: string }; returns: Record<string, number | null> }) => ({
        type: x.type,
        direction: x.direction,
        symbol: x.asset.symbol,
        r7: x.returns["7D"],
      })),
    },
    wrapped: {
      name: w.trader.name,
      persona: w.facts.persona.name,
      calls: w.facts.calls,
      win: w.facts.winRatePct,
      best: { symbol: w.facts.best.symbol, ret: w.facts.best.ret, direction: w.facts.best.direction },
    },
    play: raw.play.data.calls.slice(0, 3).map((x: { asset: { symbol: string }; direction: string; ret7d: number }) => ({
      symbol: x.asset.symbol,
      direction: x.direction,
      ret: x.ret7d,
    })),
    recap: { events: raw.recap.data.events, traders: raw.recap.data.traders, longShare: raw.recap.data.longShare },
    talk: { views: t.views, followed: t.followed, pct: t.followPct },
  };
}

export const usd = (v: number) => `${v < 0 ? "-" : "+"}$${Math.abs(Math.round(v)).toLocaleString("en-US")}`;
export const pct = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;
