/**
 * SAMPLE DATA. Fictional traders, positions, events, messages and theses, generated
 * deterministically and shaped exactly like Centaur API v2 responses. Used only when
 * CENTAUR_API_KEY is not set, and always shown under a "Sample data" banner.
 * All handles are invented. All source links point to example.com.
 */
import type {
  Asset,
  Direction,
  Horizon,
  OpenPosition,
  Position,
  PositionPerformance,
  SourceIdentity,
  SourceMessage,
  Thesis,
  ThesisBacker,
  TradeEvent,
} from "./types";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261212);
const gauss = () => {
  const u = Math.max(1e-9, rnd());
  const v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
const r2 = (x: number) => Math.round(x * 100) / 100;

/** Anchor: the hour the server process started, so ages stay consistent within a run. */
export const SAMPLE_NOW = Math.floor(Date.now() / 3_600_000) * 3_600_000;
const DAY = 86_400_000;
const WINDOW_DAYS: Record<Horizon, number> = { "1D": 1, "7D": 7, "30D": 30 };

export const SAMPLE_ASSETS: (Asset & { price: number })[] = [
  { id: 1, name: "Bitcoin", symbol: "BTC", slug: "crypto-btc", logoUrl: null, resolvedAssetClass: "crypto", price: 98000 },
  { id: 2, name: "Ethereum", symbol: "ETH", slug: "crypto-eth", logoUrl: null, resolvedAssetClass: "crypto", price: 3600 },
  { id: 3, name: "Solana", symbol: "SOL", slug: "crypto-sol", logoUrl: null, resolvedAssetClass: "crypto", price: 210 },
  { id: 4, name: "XRP", symbol: "XRP", slug: "crypto-xrp", logoUrl: null, resolvedAssetClass: "crypto", price: 2.1 },
  { id: 5, name: "Dogecoin", symbol: "DOGE", slug: "crypto-doge", logoUrl: null, resolvedAssetClass: "crypto", price: 0.31 },
  { id: 6, name: "Chainlink", symbol: "LINK", slug: "crypto-link", logoUrl: null, resolvedAssetClass: "crypto", price: 22 },
  { id: 7, name: "Avalanche", symbol: "AVAX", slug: "crypto-avax", logoUrl: null, resolvedAssetClass: "crypto", price: 38 },
  { id: 8, name: "NVIDIA", symbol: "NVDA", slug: "stocks-nvda", logoUrl: null, resolvedAssetClass: "stocks", price: 182 },
  { id: 9, name: "Tesla", symbol: "TSLA", slug: "stocks-tsla", logoUrl: null, resolvedAssetClass: "stocks", price: 410 },
  { id: 10, name: "S&P 500", symbol: "SPX", slug: "indices-spx", logoUrl: null, resolvedAssetClass: "indices", price: 6400 },
  { id: 11, name: "Gold", symbol: "XAU", slug: "commodities-xau", logoUrl: null, resolvedAssetClass: "commodities", price: 3900 },
  { id: 12, name: "Euro / US Dollar", symbol: "EURUSD", slug: "fx-eurusd", logoUrl: null, resolvedAssetClass: "fx", price: 1.16 },
];

type Archetype = "steady" | "solid" | "mixed" | "lottery" | "onedir" | "thin" | "bleeder" | "worked";

interface Profile {
  id: number;
  name: string;
  handle: string;
  platform: "X" | "TELEGRAM";
  audience: number;
  tags: { category: string; name: string }[];
  archetype: Archetype;
}

const NAMES: [string, Archetype][] = [
  ["Harbor Quant", "steady"],
  ["Slow Compounder", "steady"],
  ["Basis Watcher", "steady"],
  ["Range Desk", "steady"],
  ["Macro Lantern", "solid"],
  ["Delta Neutral Dan", "solid"],
  ["Mean Reversion Lab", "solid"],
  ["Orderflow Notes", "solid"],
  ["Pivot Journal", "solid"],
  ["Tape Reader 9", "mixed"],
  ["Weekly Swing", "mixed"],
  ["Funding Rate Fox", "mixed"],
  ["Chart Cartographer", "mixed"],
  ["Rotation Radar", "mixed"],
  ["Breakout Bureau", "mixed"],
  ["Moon Ticket", "lottery"],
  ["100x Or Bust", "lottery"],
  ["Alpha Siren", "lottery"],
  ["Giga Calls", "lottery"],
  ["Rocket Ledger", "lottery"],
  ["Perma Bull Pete", "onedir"],
  ["Only Up Club", "onedir"],
  ["Bear Bunker", "onedir"],
  ["Sol Maxi Signals", "onedir"],
  ["Quiet Sniper", "thin"],
  ["New Desk Calls", "thin"],
  ["Three Trades Tom", "thin"],
  ["Rekt Recorder", "bleeder"],
  ["Late Entry Larry", "bleeder"],
  ["Top Signal Tony", "bleeder"],
  ["Fade Factory", "solid"],
  ["Equity Edge", "steady"],
  ["FX Fieldnotes", "mixed"],
  ["Gold Bug Gazette", "onedir"],
  ["Vol Seller", "mixed"],
  ["Headline Hunter", "worked"],
];

const TAGS: Record<Archetype, { category: string; name: string }[]> = {
  steady: [{ category: "style", name: "Swing" }],
  solid: [{ category: "style", name: "Position" }],
  mixed: [{ category: "style", name: "Scalper" }],
  lottery: [{ category: "style", name: "High conviction" }],
  onedir: [{ category: "bias", name: "Directional" }],
  thin: [{ category: "status", name: "New" }],
  bleeder: [{ category: "style", name: "Momentum" }],
  worked: [{ category: "style", name: "High conviction" }],
};

export const SAMPLE_PROFILES: Profile[] = NAMES.map(([name, archetype], i) => ({
  id: 1001 + i,
  name,
  handle: name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""),
  platform: i % 3 === 1 ? "TELEGRAM" : "X",
  audience: Math.round(1500 + rnd() * 180_000),
  tags: TAGS[archetype],
  archetype,
}));

export function identityOf(p: Profile): SourceIdentity {
  return {
    platform: p.platform,
    sourceIdentityId: `sample-${p.id}`,
    displayName: p.name,
    handle: p.handle,
    avatarUrl: null,
    profileUrl: `https://example.com/sample/${p.platform.toLowerCase()}/${p.handle}`,
    audienceCount: p.audience,
  };
}

interface ArchParams {
  n: [number, number];
  mu: number;
  vol: number;
  outlierP: number;
  outlier: number;
  missP: number;
  topShare: number;
  assetsK: number;
  longP: number;
  explicitP: number;
  nullSharpe?: boolean;
}

const PARAMS: Record<Exclude<Archetype, "worked">, ArchParams> = {
  steady: { n: [45, 70], mu: 5, vol: 6, outlierP: 0, outlier: 0, missP: 0.04, topShare: 0.22, assetsK: 8, longP: 0.58, explicitP: 0.93 },
  solid: { n: [30, 50], mu: 3.5, vol: 7, outlierP: 0.02, outlier: 25, missP: 0.08, topShare: 0.35, assetsK: 6, longP: 0.62, explicitP: 0.85 },
  mixed: { n: [18, 40], mu: 0.6, vol: 9, outlierP: 0.04, outlier: 30, missP: 0.18, topShare: 0.5, assetsK: 5, longP: 0.7, explicitP: 0.65 },
  lottery: { n: [8, 16], mu: -3, vol: 6, outlierP: 0.13, outlier: 140, missP: 0.45, topShare: 0.72, assetsK: 3, longP: 0.93, explicitP: 0.5 },
  onedir: { n: [20, 40], mu: 2.5, vol: 8, outlierP: 0.03, outlier: 30, missP: 0.12, topShare: 0.84, assetsK: 3, longP: 0.97, explicitP: 0.8 },
  thin: { n: [3, 5], mu: 4, vol: 10, outlierP: 0.2, outlier: 60, missP: 0.25, topShare: 0.6, assetsK: 2, longP: 0.7, explicitP: 0.7 },
  bleeder: { n: [25, 45], mu: -3.5, vol: 7, outlierP: 0.02, outlier: 20, missP: 0.15, topShare: 0.4, assetsK: 5, longP: 0.65, explicitP: 0.6 },
};

export const SAMPLE_POSITIONS: Position[] = [];
export const SAMPLE_OPEN: OpenPosition[] = [];
export const SAMPLE_EVENTS: TradeEvent[] = [];
export const SAMPLE_MESSAGES: SourceMessage[] = [];

let posId = 500_000;
let evId = 900_000;

function perf(window: Horizon, openAt: number, ret: number, missP: number): PositionPerformance {
  if (openAt + WINDOW_DAYS[window] * DAY > SAMPLE_NOW) return { window, status: "too_young", returnPercentage: null };
  if (rnd() < missP) return { window, status: "missing_forward_price", returnPercentage: null };
  return { window, status: "ready", returnPercentage: r2(ret) };
}

const SAMPLE_TEXTS = [
  "Opening a {dir} on ${sym} here. Invalidation below the weekly low.",
  "${sym} {dir}. Sized small, adding on confirmation.",
  "Took a {dir} in ${sym}. <b>Target</b> is the prior range high.<br>Not advice.",
  "${sym} looks heavy, going {dir} from here.",
  "Back in ${sym} {dir}. Same plan as last week.",
];

function addPosition(p: Profile, openAt: number, assetId: number, direction: Direction, rets: Record<Horizon, number>, missP: number, explicitP: number, forceOpen = false) {
  const a = SAMPLE_ASSETS.find((x) => x.id === assetId)!;
  const id = ++posId;
  const openPrice = r2(a.price * (1 + gauss() * 0.06));
  const provisional = SAMPLE_NOW - openAt < 2 * DAY && rnd() < 0.5;
  const pos: Position = {
    id,
    direction,
    openAt: new Date(openAt).toISOString(),
    openPrice,
    openPriceStatus: provisional ? "provisional" : "final",
    openPriceQuotedAt: new Date(openAt + 60_000).toISOString(),
    openPriceInstrumentId: assetId * 10,
    quoteSymbol: "USD",
    timeBasedPerformances: {
      "1D": perf("1D", openAt, rets["1D"], missP / 3),
      "7D": perf("7D", openAt, rets["7D"], missP / 1.5),
      "30D": perf("30D", openAt, rets["30D"], missP),
    },
    traderId: p.id,
    assetId,
  };
  SAMPLE_POSITIONS.push(pos);

  // Open event, explicit with a source message or flagged.
  const explicit = rnd() < explicitP;
  const flag = explicit ? null : pick(["assumed", "retrospective", "nosource"] as const);
  const messageId = flag === "nosource" ? null : `sample-msg-${id}`;
  SAMPLE_EVENTS.push({
    id: ++evId,
    type: "open",
    direction,
    price: openPrice,
    quoteSymbol: "USD",
    timeOfEvent: pos.openAt,
    assumed: flag === "assumed",
    retrospective: flag === "retrospective",
    autoGenerated: false,
    positionId: id,
    traderId: p.id,
    assetId,
    messageId,
    priceStatus: pos.openPriceStatus,
    priceQuotedAt: pos.openPriceQuotedAt,
  });
  if (messageId) {
    const tpl = pick(SAMPLE_TEXTS);
    let text = tpl.replace("{dir}", direction).replace("${sym}", "$" + a.symbol);
    // One deliberately hostile message proves sanitising works.
    if (id % 97 === 0) text += ' <script>alert("xss")</script><img src=x onerror=alert(1)>';
    SAMPLE_MESSAGES.push({
      traderId: p.id,
      id: messageId,
      source: {
        platform: p.platform,
        identity: identityOf(p),
        preview: {
          platform: p.platform,
          writtenAt: pos.openAt,
          url: `https://example.com/sample/${p.platform.toLowerCase()}/${p.handle}/posts/${id}`,
          text,
        },
      },
    });
  }

  const age = SAMPLE_NOW - openAt;
  const stillOpen = forceOpen || (age < 25 * DAY && rnd() < 0.45);
  if (stillOpen) {
    const cur = rets[age > 7 * DAY ? "7D" : "1D"] + gauss() * 2;
    SAMPLE_OPEN.push({
      id,
      direction,
      openAt: pos.openAt,
      openPrice,
      openPriceStatus: pos.openPriceStatus,
      openPriceQuotedAt: pos.openPriceQuotedAt,
      openPriceInstrumentId: pos.openPriceInstrumentId,
      quoteSymbol: "USD",
      currentPrice: r2(openPrice * (1 + (direction === "long" ? cur : -cur) / 100)),
      currentReturnPercentage: r2(cur),
      traderId: p.id,
      assetId,
    });
  } else if (age > 3 * DAY) {
    const auto = rnd() > explicitP + 0.1;
    SAMPLE_EVENTS.push({
      id: ++evId,
      type: "close",
      direction,
      price: null,
      quoteSymbol: "USD",
      timeOfEvent: new Date(openAt + Math.min(age - DAY, (2 + rnd() * 20) * DAY)).toISOString(),
      assumed: false,
      retrospective: false,
      autoGenerated: auto,
      positionId: id,
      traderId: p.id,
      assetId,
      messageId: auto ? null : `sample-msg-${id}`,
      priceStatus: null,
      priceQuotedAt: null,
    });
  }
}

for (const p of SAMPLE_PROFILES) {
  if (p.archetype === "worked") {
    // The Section 6 worked example: 8 scored 30D positions, median -2, average +18,
    // win rate 37.5, Sharpe forced unavailable, ~74% one asset, ~95% long, mixed evidence.
    const r30 = [-12, -8, -5, -2.5, -1.5, 3, 8, 162];
    const assets = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 3, 2, 2];
    for (let i = 0; i < 19; i++) {
      const scored = i < 8;
      const openAt = scored ? SAMPLE_NOW - (40 + i * 9) * DAY : SAMPLE_NOW - (32 + i * 4) * DAY;
      const ret30 = scored ? r30[i] : 4;
      const rets = { "1D": ret30 / 8 + gauss(), "7D": ret30 / 2.5 + gauss(), "30D": ret30 };
      addPosition(p, openAt, assets[i], i === 18 ? "short" : "long", rets, 0, 0.6);
      const pos = SAMPLE_POSITIONS[SAMPLE_POSITIONS.length - 1];
      if (!scored) pos.timeBasedPerformances["30D"] = { window: "30D", status: "missing_forward_price", returnPercentage: null };
      else pos.timeBasedPerformances["30D"] = { window: "30D", status: "ready", returnPercentage: ret30 };
    }
    continue;
  }
  const a = PARAMS[p.archetype];
  const n = Math.round(a.n[0] + rnd() * (a.n[1] - a.n[0]));
  const shuffled = [...SAMPLE_ASSETS].sort(() => rnd() - 0.5);
  const top = p.handle.startsWith("sol_") ? 3 : p.handle.startsWith("gold_") ? 11 : p.handle.startsWith("equity_") ? 8 : shuffled[0].id;
  const others = shuffled.filter((x) => x.id !== top).slice(0, a.assetsK - 1).map((x) => x.id);
  const shortBias = p.handle.startsWith("bear_");
  for (let i = 0; i < n; i++) {
    const openAt = SAMPLE_NOW - Math.floor(rnd() * 150 * DAY) - 3_600_000;
    const assetId = rnd() < a.topShare || others.length === 0 ? top : pick(others);
    const isLong = rnd() < a.longP;
    const direction: Direction = shortBias ? (isLong ? "short" : "long") : isLong ? "long" : "short";
    const out = rnd() < a.outlierP ? a.outlier * (0.6 + rnd()) : 0;
    const base30 = a.mu + gauss() * a.vol + out;
    const rets = { "1D": base30 / 6 + gauss() * a.vol / 4, "7D": base30 / 2.2 + gauss() * a.vol / 2.5, "30D": base30 };
    addPosition(p, openAt, assetId, direction, rets, a.missP, a.explicitP, i === 0 && p.archetype !== "thin");
  }
}

/* ------------------------------- Theses ------------------------------- */

interface ThesisSeed {
  assetId: number;
  side: "long" | "short";
  title: string;
  statement: string;
  category: string;
  mustBeTrue: string;
  wrongIf: string;
  status: Thesis["status"];
  importance: number;
  backers: string[];
}

const THESIS_SEEDS: ThesisSeed[] = [
  { assetId: 1, side: "long", title: "BTC holds the range low and rotates to the high", statement: "Spot demand absorbs supply at the range low and price rotates back to the range high.", category: "Technical", mustBeTrue: "Daily closes stay above the range low.", wrongIf: "Two daily closes below the range low.", status: "active", importance: 182.4, backers: ["harbor_quant", "macro_lantern", "orderflow_notes", "perma_bull_pete", "moon_ticket", "weekly_swing"] },
  { assetId: 2, side: "long", title: "ETH outperforms BTC into the next upgrade", statement: "Upgrade anticipation lifts ETH relative to BTC.", category: "Fundamental", mustBeTrue: "ETH/BTC makes a higher low on the weekly chart.", wrongIf: "ETH/BTC breaks its yearly low.", status: "emerging", importance: 64.2, backers: ["slow_compounder", "pivot_journal", "alpha_siren"] },
  { assetId: 3, side: "long", title: "SOL ecosystem flows keep SOL bid", statement: "On-chain activity and new launches keep spot demand for SOL elevated.", category: "Flow/Positioning", mustBeTrue: "Network activity stays near recent highs.", wrongIf: "Activity drops by half for two weeks.", status: "active", importance: 97.1, backers: ["sol_maxi_signals", "only_up_club", "100x_or_bust", "giga_calls"] },
  { assetId: 8, side: "long", title: "NVDA guidance beats and sets a new high", statement: "Data center demand drives another guidance raise.", category: "Fundamental", mustBeTrue: "Hyperscaler capital spending guidance is not cut.", wrongIf: "Guidance is flat or lower.", status: "target_hit", importance: 41.9, backers: ["equity_edge", "rotation_radar", "basis_watcher"] },
  { assetId: 10, side: "short", title: "SPX pulls back as breadth narrows", statement: "Narrow leadership leaves the index vulnerable to a 5% pullback.", category: "Macro", mustBeTrue: "Fewer than half of members stay above their 50-day average.", wrongIf: "Breadth expands to a new high.", status: "stale", importance: 18.4, backers: ["bear_bunker", "fade_factory"] },
  { assetId: 11, side: "long", title: "Gold extends on central bank buying", statement: "Official sector demand keeps gold supported on dips.", category: "Macro", mustBeTrue: "Reported central bank purchases stay positive.", wrongIf: "Real yields rise sharply for a month.", status: "active", importance: 55.3, backers: ["gold_bug_gazette", "macro_lantern", "range_desk"] },
  { assetId: 5, side: "long", title: "DOGE runs on renewed retail attention", statement: "Social attention spikes and DOGE doubles.", category: "Sentiment", mustBeTrue: "Retail volume share rises.", wrongIf: "Attention fades within two weeks.", status: "invalidated", importance: 12.7, backers: ["moon_ticket", "rocket_ledger", "headline_hunter"] },
  { assetId: 12, side: "short", title: "EURUSD weakens on rate divergence", statement: "Rate expectations diverge and the euro weakens against the dollar.", category: "Macro", mustBeTrue: "The policy rate gap widens.", wrongIf: "Euro area data surprises strongly higher.", status: "emerging", importance: 23.6, backers: ["fx_fieldnotes", "delta_neutral_dan"] },
  { assetId: 1, side: "short", title: "BTC funding overheats and flushes", statement: "Crowded long funding resolves with a sharp flush lower.", category: "Flow/Positioning", mustBeTrue: "Funding stays elevated for a week.", wrongIf: "Funding normalises without a price drop.", status: "played_out", importance: 30.2, backers: ["funding_rate_fox", "mean_reversion_lab", "vol_seller"] },
  { assetId: 6, side: "long", title: "LINK reprices on new data partnerships", statement: "New partnerships drive a re-rating of LINK.", category: "Sector/Theme", mustBeTrue: "Announced integrations go live on schedule.", wrongIf: "Integrations are delayed past the quarter.", status: "expired", importance: 9.8, backers: ["chart_cartographer", "headline_hunter", "late_entry_larry"] },
];

export const SAMPLE_THESES: (Thesis & { backerItems: ThesisBacker[] })[] = THESIS_SEEDS.map((s, i) => {
  const backerItems: ThesisBacker[] = s.backers
    .map((h) => SAMPLE_PROFILES.find((p) => p.handle === h))
    .filter((p): p is Profile => Boolean(p))
    .map((p, j) => ({
      traderId: p.id,
      traderName: p.name,
      muted: false,
      counts: true,
      weight: r2(1 - j * 0.08),
      firstVoicedAt: new Date(SAMPLE_NOW - (40 + j * 3) * DAY).toISOString(),
      lastVoicedAt: new Date(SAMPLE_NOW - (2 + j) * DAY).toISOString(),
      lastSupportAt: new Date(SAMPLE_NOW - (2 + j) * DAY).toISOString(),
    }));
  const ended = ["invalidated", "target_hit", "expired", "played_out"].includes(s.status);
  return {
    id: 7001 + i,
    assetId: s.assetId,
    kind: s.category === "Technical" ? "technical" : "standard",
    side: s.side,
    title: s.title,
    statement: s.statement,
    category: s.category,
    horizon: "swing",
    mustBeTrue: s.mustBeTrue,
    wrongIf: s.wrongIf,
    status: s.status,
    importance: s.importance,
    backerCount: backerItems.length,
    firstVoicedAt: new Date(SAMPLE_NOW - 45 * DAY).toISOString(),
    lastSupportAt: new Date(SAMPLE_NOW - 2 * DAY).toISOString(),
    end: ended ? { at: new Date(SAMPLE_NOW - 5 * DAY).toISOString(), reason: s.status } : null,
    supportCounts: { voices: backerItems.length * 2, tradeEvents: backerItems.length, tradeViews: 1 },
    backerItems,
  };
});
