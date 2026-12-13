/**
 * Centaur API v2 types.
 * Transcribed from https://api.centaur.io/v2/openapi.json (fetched 12 December 2026).
 * Only the fields this product reads are typed. Field names match the spec exactly.
 */

export type Horizon = "1D" | "7D" | "30D";
export const HORIZONS: readonly Horizon[] = ["1D", "7D", "30D"] as const;
export type SourcePlatform = "X" | "TELEGRAM";
export type Direction = "long" | "short";

export interface Envelope<T> {
  success: true;
  data: T;
  requestId: string;
}

export interface ErrorEnvelope {
  success: false;
  error: { code: string; message: string; details?: Record<string, unknown> };
  requestId?: string;
}

export interface SourceIdentity {
  platform: SourcePlatform;
  sourceIdentityId: string;
  displayName: string | null;
  handle: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  audienceCount: number | null;
}

/* GET /v2/traders (trader directory; `search` matches name, slug, display name, handle or profile URL) */
export interface TraderDirectoryEntry {
  id: number;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  source: SourceIdentity | null;
}
export interface TraderDirectoryData {
  results: TraderDirectoryEntry[];
  meta: { hasMore: boolean; nextCursor: string | null; serverTime: string };
}

/* POST /v2/traders/rankings/query */
export type RankingMetricId =
  | "position_count"
  | "mean_return_pct"
  | "median_return_pct"
  | "win_rate_pct"
  | "return_mean_over_sample_sd";

export interface RankingsQueryBody {
  cohort?: { traderIds?: number[]; sourcePlatforms?: SourcePlatform[]; signalVisibility?: "public" | "accessible" };
  positions?: { assetIds?: number[]; direction?: Direction; openedAt?: { gte: string; lt: string } };
  metric: { id: "position_count" } | { id: Exclude<RankingMetricId, "position_count">; horizon: Horizon };
  minScoredPositions?: number;
  order?: "asc" | "desc";
  limit?: number;
  include?: "traders"[];
}

export interface RankingRow {
  rank: number;
  traderId: number;
  value: number;
  sampled: number;
  scored: number | null;
  coverage: number | null;
}

export interface RankingsIncludedTrader {
  id: number;
  name: string;
  slug: string | null;
  avatarUrl: string | null;
  source: SourceIdentity | null;
}

export interface RankingsQueryData {
  context: {
    selection: { minScoredPositions: number | null; order: "asc" | "desc" };
    time: { requested: { gte: string; lt: string }; applied: { gte: string; lt: string }; horizon?: Horizon };
    completeness: {
      kind: "top_k";
      complete: boolean;
      matchedTraders: number;
      sampledTraders: number;
      qualifiedTraders: number;
      returned: number;
    };
    freshness: { calculatedAt: string };
  };
  rows: RankingRow[];
  included?: { traders: RankingsIncludedTrader[]; unavailableTraderIds: number[] };
}

/* GET /v2/traders/stats */
export interface WindowPerformance {
  window: Horizon;
  averageReturnPercentage: number | null;
  medianReturnPercentage: number | null;
  winRatePercentage: number | null;
  sharpeRatio: number | null;
  positionsCount: number;
  coverage: { sampledPositionsCount: number; scoredPositionsCount: number; ratio: number | null } | null;
}

export interface TraderStats {
  traderId: number;
  source: SourceIdentity | null;
  tags: { category: string; name: string }[];
  summary: {
    timeBasedPerformances: Record<Horizon, WindowPerformance>;
    assetFocus: { assetId: number; positionsCount: number; sharePercentage: number }[];
    directionBias: {
      label: "long" | "short" | "neutral";
      longCount: number;
      shortCount: number;
      longPercentage: number | null;
      shortPercentage: number | null;
    };
  };
}

export interface TraderStatsData {
  filtersApplied: { appliedTimeRange: { startTime: string | null; endTime: string | null } };
  results: TraderStats[];
  meta: { requestedTraderIds: number[]; missingTraderIds: number[]; serverTime: string };
}

/* GET /v2/positions and /v2/positions/open */
export type PerformanceStatus =
  | "ready"
  | "too_young"
  | "missing_forward_price"
  | "missing_entry_price"
  | "zero_entry_price"
  | "calculation_error";

export interface PositionPerformance {
  window: Horizon;
  status: PerformanceStatus;
  returnPercentage: number | null;
}

export interface Position {
  id: number;
  direction: Direction;
  openAt: string;
  openPrice: number | null;
  openPriceStatus: "final" | "provisional" | "" | null;
  openPriceQuotedAt: string | null;
  openPriceInstrumentId: number | null;
  quoteSymbol: string | null;
  timeBasedPerformances: Record<Horizon, PositionPerformance | null>;
  traderId: number;
  assetId: number;
}

export interface OpenPosition {
  id: number;
  direction: Direction;
  openAt: string;
  openPrice: number | null;
  openPriceStatus: "final" | "provisional" | "" | null;
  openPriceQuotedAt: string | null;
  openPriceInstrumentId: number | null;
  quoteSymbol: string | null;
  currentPrice: number | null;
  currentReturnPercentage: number | null;
  traderId: number;
  assetId: number;
}

export interface PageMeta {
  hasMore: boolean;
  nextCursor: string | null;
  serverTime: string;
}

export interface PositionsData {
  results: Position[];
  meta: PageMeta;
}
export interface OpenPositionsData {
  results: OpenPosition[];
  meta: PageMeta;
}

/* GET /v2/events */
export interface TradeEvent {
  id: number;
  type: "open" | "close" | "increase" | "decrease";
  direction: Direction;
  price: number | null;
  quoteSymbol: string | null;
  timeOfEvent: string;
  assumed: boolean;
  retrospective: boolean;
  autoGenerated: boolean;
  positionId: number;
  traderId: number;
  assetId: number;
  messageId: string | null;
  priceStatus: "final" | "provisional" | "" | null;
  priceQuotedAt: string | null;
}
export interface EventsData {
  results: TradeEvent[];
  meta: PageMeta;
}

/* GET /v2/messages */
export interface SourceMessage {
  traderId: number;
  id: string;
  source: {
    platform: SourcePlatform;
    identity: SourceIdentity;
    preview: {
      platform: SourcePlatform;
      writtenAt: string;
      url: string | null;
      text: string | null;
    };
  };
}
export interface MessagesData {
  results: SourceMessage[];
  meta: PageMeta;
}

/* GET /v2/assets */
export interface Asset {
  id: number;
  name: string;
  symbol: string;
  slug: string | null;
  logoUrl: string | null;
  assetClass?: string;
  resolvedAssetClass?: string;
}
export interface AssetsData {
  results: Asset[];
  meta: PageMeta;
}

/* Theses */
export type ThesisStatus =
  | "active"
  | "emerging"
  | "stale"
  | "invalidated"
  | "target_hit"
  | "expired"
  | "played_out";

export interface Thesis {
  id: number;
  assetId: number;
  kind: "standard" | "technical";
  side: "long" | "short" | "both";
  title: string;
  statement: string;
  category: string;
  horizon: "tactical" | "swing" | "structural" | "" | null;
  mustBeTrue: string | null;
  wrongIf: string | null;
  status: ThesisStatus;
  importance: number;
  backerCount: number;
  firstVoicedAt: string | null;
  lastSupportAt: string | null;
  end?: { at: string; reason: string } | null;
  supportCounts?: { voices: number; tradeEvents: number; tradeViews: number };
  latestSupport?: { kind: string; id: number; traderId: number; at: string }[];
}

export interface ThesesListData {
  theses: Thesis[];
}

export interface ThesisBacker {
  traderId: number;
  traderName: string;
  muted: boolean;
  counts: boolean;
  weight: number;
  firstVoicedAt: string;
  lastVoicedAt: string;
  lastSupportAt: string;
}

export interface ThesisDetailData {
  requestedId: number;
  thesisId: number;
  thesis: Thesis;
  backers: { items: ThesisBacker[]; total: number; returned: number };
  links?: {
    items: { kind: string; id: number; traderId: number; supportAt: string; direction: Direction; messageId: string | null }[];
    total: number;
    nextCursor: string | null;
  };
}

export interface ThesisFeedbackBody {
  thesisId: number;
  rating: "up" | "down";
}

/* Position Intelligence */
export interface SignalCoverage {
  requestedAssets: number;
  availableAssets: number;
  insufficientHistoryAssets: number;
  missingAssets: number;
  failedAssets: number;
}
export type PriceStatus = "available" | "missing" | "failed";

export interface CrowdFadeRow {
  assetId: number;
  direction: Direction;
  traderCount: number;
  positionCount: number;
  averageEntry: number | null;
  currentPrice: number | null;
  currentQuoteAt: string | null;
  priceStatus: PriceStatus;
  openReturnPercent: number | null;
  net: number;
  fadeDirection: Direction;
}
export interface CrowdFadeData {
  calculationAt: string;
  coverage: SignalCoverage;
  results: CrowdFadeRow[];
}

export interface SmartMoneySide {
  direction: Direction;
  longs: number;
  shorts: number;
  net: number;
  eligibleCount: number;
  netPercent: number | null;
  averageEntry: number | null;
  currentPrice: number | null;
  currentQuoteAt: string | null;
  priceStatus: PriceStatus;
  openReturnPercent: number | null;
}
export interface SmartMoneyRow {
  assetId: number;
  gap: number | null;
  smart: SmartMoneySide;
  crowd: SmartMoneySide;
}
export interface SmartMoneyData {
  calculationAt: string;
  coverage: SignalCoverage;
  results: SmartMoneyRow[];
}

export interface TrendingRow {
  assetId: number;
  direction: Direction;
  traderCount: number;
  positionCount: number;
  currentPrice: number | null;
  currentQuoteAt: string | null;
  priceStatus: PriceStatus;
  openReturnPercent: number | null;
  netNow: number;
  netBefore: number;
  delta: number;
}
export interface TrendingData {
  calculationAt: string;
  coverage: SignalCoverage;
  results: TrendingRow[];
}
