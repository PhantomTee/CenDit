import { staticFile } from "remotion";

/** Every number the explainer shows, worked out from the live capture in capture/out/data.json. */
export type Facts = {
  capturedAt: string;
  btc: { long: number; short: number };
  test: {
    pickFrom: string; pickTo: string; testFrom: string; testTo: string;
    picks: { name: string; right: number; of: number }[];
    /** Profit or loss on each $100, trade by trade, in order. */
    each: number[];
    top: { trades: number; won: number; total: number; per100: number };
    busy: { trades: number; won: number; total: number; per100: number };
  };
  post: { trader: string; platform: string; text: string; symbol: string; after7d: number };
  wrapped: { name: string; trades: number; winPct: number };
  game: { symbol: string; name: string; direction: string; ret: number; trader: string };
  day: { trades: number; traders: number; assets: { symbol: string; name: string; up: number; down: number }[] };
  talk: { views: number; followed: number };
};

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

export async function loadFacts(): Promise<Facts> {
  const raw = await fetch(staticFile("data.json")).then((r) => r.json());
  if (raw.backtest.freshness?.source !== "live") throw new Error("The capture is not live data. Recapture before rendering.");
  const b = raw.backtest.data;
  const curve: number[] = b.cohort.curve.map((p: { pnl: number }) => p.pnl);
  if (curve.length !== b.cohort.stats.calls) throw new Error("The picked curve is thinned, so it cannot be split into single trades.");
  const side = (s: { calls: number; winRatePct: number; totalPnl: number }) => ({
    trades: s.calls,
    won: Math.round((s.calls * s.winRatePct) / 100),
    total: s.totalPnl,
    per100: 100 + s.totalPnl / s.calls,
  });
  const c = raw.check.data;
  const open = c.trades.find((t: { type: string }) => t.type === "open");
  const g = raw.play.data.calls[1];
  const w = raw.wrapped.data;
  return {
    capturedAt: raw.capturedAt,
    btc: { long: raw.portfolio.data.holdings[0].longTraders, short: raw.portfolio.data.holdings[0].shortTraders },
    test: {
      pickFrom: day(b.periods.pickStart), pickTo: day(b.periods.pickEnd), testFrom: day(b.periods.testStart), testTo: day(b.periods.testEnd),
      picks: b.picked.map((p: { name: string; pickValue: number; pickCalls: number }) => ({ name: p.name, right: Math.round((p.pickValue * p.pickCalls) / 100), of: p.pickCalls })),
      each: curve.map((v, i) => v - (i ? curve[i - 1] : 0)),
      top: side(b.cohort.stats),
      busy: side(b.rest.stats),
    },
    post: { trader: c.trader.name, platform: c.platform === "TELEGRAM" ? "Telegram" : "X", text: c.message.text, symbol: open.asset.symbol, after7d: open.returns["7D"] },
    wrapped: { name: w.trader.name, trades: w.facts.calls, winPct: w.facts.winRatePct },
    game: { symbol: g.asset.symbol, name: g.asset.name, direction: g.direction, ret: g.ret7d, trader: g.trader?.name ?? "" },
    day: {
      trades: raw.recap.data.events,
      traders: raw.recap.data.traders,
      assets: raw.recap.data.piledInto.slice(0, 4).map((a: { symbol: string; name: string; openLong: number; openShort: number }) => ({ symbol: a.symbol, name: a.name, up: a.openLong, down: a.openShort })),
    },
    talk: { views: raw.talk.data.views, followed: raw.talk.data.followed },
  };
}
