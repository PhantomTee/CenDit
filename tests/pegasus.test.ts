import { describe, expect, it } from "vitest";
import {
  backtest,
  backtestPeriods,
  followedThrough,
  longestWinStreak,
  parseHoldings,
  parsePostUrl,
  persona,
  portfolioLine,
  recapAssets,
  roundNumber,
  samePost,
  seededPick,
  stance,
  talkTable,
  thin,
  wrappedFacts,
  type WrappedCall,
} from "@/lib/pegasus/calc";

const DAY = 86_400_000;

describe("Portfolio Check", () => {
  it("cleans typed holdings", () => {
    expect(parseHoldings("nvda, $sol  btc;sol eth")).toEqual(["NVDA", "SOL", "BTC", "ETH"]);
    expect(parseHoldings("")).toEqual([]);
    expect(parseHoldings(Array.from({ length: 20 }, (_, i) => `T${i}`).join(" "))).toHaveLength(12);
  });

  it("needs two to one before calling a side", () => {
    expect(stance({ longTraders: 0, shortTraders: 0 })).toBe("quiet");
    expect(stance({ longTraders: 4, shortTraders: 2 })).toBe("agree");
    expect(stance({ longTraders: 2, shortTraders: 0 })).toBe("agree");
    expect(stance({ longTraders: 1, shortTraders: 0 })).toBe("split");
    expect(stance({ longTraders: 3, shortTraders: 2 })).toBe("split");
    expect(stance({ longTraders: 1, shortTraders: 3 })).toBe("against");
  });

  it("writes the summary in plain words", () => {
    expect(portfolioLine(["agree", "agree", "split"])).toBe("Tracked traders lean your way on 2 of 3 and are split on 1.");
    expect(portfolioLine(["agree"])).toBe("Tracked traders lean your way on 1 of 1.");
  });
});

describe("Copy Backtest", () => {
  it("adds $100 per call and tracks the deepest drop", () => {
    const r = backtest([
      { traderId: 1, openAt: "2026-01-01", ret: 10 },
      { traderId: 2, openAt: "2026-01-03", ret: -20 },
      { traderId: 1, openAt: "2026-01-02", ret: 5 },
    ]);
    expect(r.curve.map((p) => p.pnl)).toEqual([10, 15, -5]);
    expect(r.stats.totalPnl).toBe(-5);
    expect(r.stats.maxDrawdown).toBe(20);
    expect(r.stats.winRatePct).toBeCloseTo(66.67, 1);
    expect(r.stats.traders).toBe(2);
  });

  it("never lets the pick period overlap the test period", () => {
    const now = Date.UTC(2026, 11, 14);
    const p = backtestPeriods(now, 60, "7D");
    expect(Date.parse(p.pickEnd)).toBe(Date.parse(p.testStart));
    expect(Date.parse(p.testEnd)).toBe(now - 7 * DAY);
    expect(Date.parse(p.testEnd) - Date.parse(p.testStart)).toBe(60 * DAY);
  });

  it("thins long curves but keeps both ends", () => {
    const xs = Array.from({ length: 1000 }, (_, i) => i);
    const t = thin(xs, 50);
    expect(t).toHaveLength(50);
    expect(t[0]).toBe(0);
    expect(t[49]).toBe(999);
  });
});

describe("Check a Post", () => {
  it("reads X links and the time inside the post id", () => {
    const p = parsePostUrl("https://twitter.com/SomeTrader/status/1866000000000000000?s=20");
    expect(p?.platform).toBe("X");
    expect(p?.handle).toBe("sometrader");
    expect(p?.url).toBe("https://x.com/SomeTrader/status/1866000000000000000");
    expect(p?.postedAt?.slice(0, 7)).toBe("2024-12");
  });

  it("reads Telegram links, with or without /s/", () => {
    expect(parsePostUrl("https://t.me/somechannel/123")).toMatchObject({ platform: "TELEGRAM", handle: "somechannel", postId: "123" });
    expect(parsePostUrl("https://t.me/s/somechannel/123")?.postId).toBe("123");
  });

  it("rejects anything that is not a single post", () => {
    expect(parsePostUrl("hello")).toBeNull();
    expect(parsePostUrl("https://x.com/name")).toBeNull();
    expect(parsePostUrl("https://evil.com/name/status/1")).toBeNull();
  });

  it("matches the same post across x.com and twitter.com", () => {
    const p = parsePostUrl("https://x.com/a/status/1866000000000000000")!;
    expect(samePost("https://twitter.com/A/status/1866000000000000000", p)).toBe(true);
    expect(samePost("https://x.com/a/status/1866000000000000001", p)).toBe(false);
    expect(samePost(null, p)).toBe(false);
  });
});

describe("Trader Wrapped", () => {
  const call = (over: Partial<WrappedCall>): WrappedCall => ({ id: 1, assetId: 1, symbol: "BTC", direction: "long", openAt: "2026-03-01T00:00:00Z", closeAt: null, ret: 1, horizon: "30D", ...over });

  it("counts the longest run of winners in open order", () => {
    const calls = [call({ openAt: "2026-01-01", ret: 1 }), call({ openAt: "2026-01-03", ret: 1 }), call({ openAt: "2026-01-02", ret: -1 }), call({ openAt: "2026-01-04", ret: 2 }), call({ openAt: "2026-01-05", ret: null })];
    expect(longestWinStreak(calls)).toBe(2);
  });

  it("finds best, worst, favourite and busiest month", () => {
    const f = wrappedFacts(
      [call({ id: 1, ret: 12, symbol: "SOL" }), call({ id: 2, ret: -4 }), call({ id: 3, ret: 3, openAt: "2026-04-02T00:00:00Z" }), call({ id: 4, ret: null, direction: "short" })],
      "2026-12-14T00:00:00Z",
    );
    expect(f.best?.id).toBe(1);
    expect(f.worst?.id).toBe(2);
    expect(f.favourite).toEqual({ symbol: "BTC", calls: 3 });
    expect(f.busiestMonth).toEqual({ month: "2026-03", calls: 3 });
    expect(f.longSharePct).toBe(75);
    expect(f.winRatePct).toBeCloseTo(66.67, 1);
  });

  it("picks the persona from fixed rules, in order", () => {
    const base = { calls: 10, assets: 5, longSharePct: 50, winRatePct: 50, medianPct: 0, favourite: { symbol: "BTC", calls: 2 }, best: null, worst: null, longestStreak: 1, longestHoldDays: 5, longestHold: null, busiestMonth: null };
    expect(persona({ ...base, calls: 70 }).name).toBe("The Machine");
    expect(persona({ ...base, winRatePct: 70 }).name).toBe("The Sniper");
    expect(persona({ ...base, favourite: { symbol: "BTC", calls: 6 } }).name).toBe("The Specialist");
    expect(persona({ ...base, longSharePct: 30 }).name).toBe("The Contrarian");
    expect(persona(base).name).toBe("The Allrounder");
  });
});

describe("Follow or Fade", () => {
  it("gives everyone the same round on the same day", () => {
    const xs = Array.from({ length: 100 }, (_, i) => i);
    expect(seededPick(xs, "pegasus-2026-12-14", 10)).toEqual(seededPick(xs, "pegasus-2026-12-14", 10));
    expect(seededPick(xs, "pegasus-2026-12-14", 10)).not.toEqual(seededPick(xs, "pegasus-2026-12-15", 10));
    expect(new Set(seededPick(xs, "x", 10)).size).toBe(10);
  });

  it("numbers rounds from 14 Dec 2026", () => {
    expect(roundNumber("2026-12-14")).toBe(1);
    expect(roundNumber("2026-12-16T10:00:00Z")).toBe(3);
  });
});

describe("Talk vs Trade", () => {
  const v = { traderId: 1, assetId: 5, direction: "long" as const, writtenAt: "2026-12-01T00:00:00Z" };
  it("counts a view as followed only for the same asset and side within 7 days", () => {
    expect(followedThrough(v, [{ traderId: 1, assetId: 5, direction: "long", openAt: "2026-12-04T00:00:00Z" }])).toBe(true);
    expect(followedThrough(v, [{ traderId: 1, assetId: 5, direction: "short", openAt: "2026-12-04T00:00:00Z" }])).toBe(false);
    expect(followedThrough(v, [{ traderId: 1, assetId: 5, direction: "long", openAt: "2026-12-09T00:00:00Z" }])).toBe(false);
    expect(followedThrough(v, [{ traderId: 1, assetId: 5, direction: "long", openAt: "2026-11-30T00:00:00Z" }])).toBe(false);
    expect(followedThrough(v, [{ traderId: 2, assetId: 5, direction: "long", openAt: "2026-12-02T00:00:00Z" }])).toBe(false);
  });

  it("builds per-trader rows", () => {
    const rows = talkTable([v, { ...v, assetId: 6 }], [{ traderId: 1, assetId: 5, direction: "long", openAt: "2026-12-02T00:00:00Z" }], "traderId");
    expect(rows).toEqual([{ key: 1, views: 2, followed: 1, trades: 1, followPct: 50 }]);
  });
});

describe("Daily Recap", () => {
  it("counts distinct traders per asset and side", () => {
    const e = (traderId: number, type: "open" | "close", direction: "long" | "short", assetId = 1) => ({ type, direction, traderId, assetId, symbol: assetId === 1 ? "BTC" : "ETH", name: "", at: "" });
    const rows = recapAssets([e(1, "open", "long"), e(1, "open", "long"), e(2, "open", "short"), e(3, "close", "long"), e(4, "open", "long", 2)]);
    expect(rows[0]).toMatchObject({ symbol: "BTC", openLong: 1, openShort: 1, closes: 1, traders: 3 });
    expect(rows[1]).toMatchObject({ symbol: "ETH", traders: 1 });
  });
});
