/**
 * Paper copy simulator. Pure functions. Every assumption is an explicit input.
 * Centaur provides fixed-window percentage returns only: no size, leverage,
 * margin, fills or execution. Everything else here is an invented assumption.
 */
import type { WindowKey } from "./score";

export interface SimPosition {
  id: number;
  openAt: string;
  assetLabel: string;
  direction: "long" | "short";
  /** Centaur returnPercentage at the chosen window, only positions with status ready. */
  returnPct: number;
}

export interface SimAssumptions {
  window: WindowKey;
  /** Percent of current simulated equity put into each copied position. */
  allocationPct: number;
  /** Minutes between the trader's open and the simulated copy. */
  delayMinutes: number;
  /** Fee percent charged on entry and again on exit. */
  feePct: number;
  /** Slippage percent charged on entry and again on exit. */
  slippagePct: number;
  /** Optional starting balance typed by the user. Used only to show a simulated currency figure. */
  startingBalance: number | null;
}

export interface SimTrade {
  id: number;
  openAt: string;
  assetLabel: string;
  direction: "long" | "short";
  centaurReturnPct: number;
  delayFactor: number;
  netReturnPct: number;
  equityAfterPct: number;
}

export interface SimResult {
  copied: number;
  simulatedReturnPct: number;
  winRateAfterCostsPct: number | null;
  best: SimTrade | null;
  worst: SimTrade | null;
  curve: { i: number; equityPct: number }[];
  trades: SimTrade[];
  endingBalance: number | null;
}

export const WINDOW_MINUTES: Record<WindowKey, number> = { "1D": 1440, "7D": 10080, "30D": 43200 };

export function validateAssumptions(a: SimAssumptions): string[] {
  const errs: string[] = [];
  if (!(a.allocationPct > 0 && a.allocationPct <= 100)) errs.push("Allocation must be above 0 and at most 100 percent.");
  if (!(a.delayMinutes >= 0 && a.delayMinutes <= WINDOW_MINUTES[a.window])) errs.push("Delay must be between 0 and the window length in minutes.");
  if (!(a.feePct >= 0 && a.feePct <= 10)) errs.push("Fee must be between 0 and 10 percent.");
  if (!(a.slippagePct >= 0 && a.slippagePct <= 10)) errs.push("Slippage must be between 0 and 10 percent.");
  if (a.startingBalance !== null && !(a.startingBalance > 0)) errs.push("Starting balance must be positive, or left empty.");
  return errs;
}

/**
 * Delay model: the price is assumed to move in a straight line from the open to the
 * window snapshot, so a copy delayed by d minutes captures (1 - d / windowMinutes)
 * of the move. Costs: fee and slippage are each paid on entry and on exit.
 */
export function netPositionReturn(returnPct: number, a: SimAssumptions): { net: number; delayFactor: number } {
  const delayFactor = Math.max(0, 1 - a.delayMinutes / WINDOW_MINUTES[a.window]);
  const net = returnPct * delayFactor - 2 * (a.feePct + a.slippagePct);
  return { net, delayFactor };
}

export function simulate(positions: SimPosition[], a: SimAssumptions): SimResult {
  const sorted = [...positions]
    .filter((p) => Number.isFinite(p.returnPct))
    .sort((x, y) => x.openAt.localeCompare(y.openAt) || x.id - y.id);
  let equity = 1;
  const curve = [{ i: 0, equityPct: 0 }];
  const trades: SimTrade[] = [];
  sorted.forEach((p, idx) => {
    const { net, delayFactor } = netPositionReturn(p.returnPct, a);
    equity = equity * (1 + ((a.allocationPct / 100) * net) / 100);
    if (equity < 0) equity = 0;
    trades.push({
      id: p.id,
      openAt: p.openAt,
      assetLabel: p.assetLabel,
      direction: p.direction,
      centaurReturnPct: p.returnPct,
      delayFactor,
      netReturnPct: net,
      equityAfterPct: (equity - 1) * 100,
    });
    curve.push({ i: idx + 1, equityPct: (equity - 1) * 100 });
  });
  const wins = trades.filter((t) => t.netReturnPct > 0).length;
  const best = trades.reduce<SimTrade | null>((b, t) => (!b || t.netReturnPct > b.netReturnPct ? t : b), null);
  const worst = trades.reduce<SimTrade | null>((b, t) => (!b || t.netReturnPct < b.netReturnPct ? t : b), null);
  return {
    copied: trades.length,
    simulatedReturnPct: (equity - 1) * 100,
    winRateAfterCostsPct: trades.length ? (wins / trades.length) * 100 : null,
    best,
    worst,
    curve,
    trades,
    endingBalance: a.startingBalance !== null ? a.startingBalance * equity : null,
  };
}
