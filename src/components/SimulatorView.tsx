"use client";
import { useMemo, useState } from "react";
import type { LeaderboardData, ReceiptData } from "@/lib/data/types";
import { simulate, validateAssumptions, WINDOW_MINUTES, type SimAssumptions } from "@/lib/audit/simulate";
import { EquityChart } from "./EquityChart";
import { BandBadge, Empty, ErrorState, fmtDate, FreshnessLabel, Loading, Num, Pct, useApi, WindowToggle } from "./ui";

export function SimulatorView({ initialTrader, initialWindow }: { initialTrader: string; initialWindow: "1D" | "7D" | "30D" }) {
  const [trader, setTrader] = useState(initialTrader);
  const [window, setWindow] = useState(initialWindow);
  const [allocation, setAllocation] = useState(10);
  const [delay, setDelay] = useState(30);
  const [fee, setFee] = useState(0.1);
  const [slippage, setSlippage] = useState(0.1);
  const [balance, setBalance] = useState("");

  const board = useApi<LeaderboardData>(`/api/leaderboard?window=${window}`);
  const receipt = useApi<ReceiptData>(trader ? `/api/traders/${encodeURIComponent(trader)}?window=${window}` : null);

  const a: SimAssumptions = {
    window,
    allocationPct: allocation,
    delayMinutes: delay,
    feePct: fee,
    slippagePct: slippage,
    startingBalance: balance.trim() === "" ? null : Number(balance),
  };
  const errors = validateAssumptions(a);

  const result = useMemo(() => {
    if (receipt.state !== "ok" || errors.length) return null;
    const positions = receipt.data.positions
      .filter((p) => p.returns[window].status === "ready" && p.returns[window].value !== null)
      .map((p) => ({ id: p.id, openAt: p.openAt, assetLabel: p.asset?.symbol ?? `#${p.id}`, direction: p.direction, returnPct: p.returns[window].value as number }));
    return simulate(positions, a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt, window, allocation, delay, fee, slippage, balance, errors.length]);

  return (
    <>
      <h1>Paper copy simulator</h1>
      <div className="assume" role="note" aria-labelledby="assume-h">
        <h2 id="assume-h" style={{ marginTop: 0 }}>
          Assumptions, read these first
        </h2>
        <p>
          This is a paper simulation using Centaur percentage returns at fixed {window} snapshots, with invented sizing, delay, fee and slippage assumptions,
          because Centaur does not provide position size, leverage, margin or execution. It is not a prediction and not advice. No trade is placed.
        </p>
        <ul>
          <li>Each scored position is copied once, in order of open time, with {allocation}% of current simulated equity. Positions are treated as sequential, not overlapping.</li>
          <li>
            The return per position is the Centaur {window} returnPercentage. Unscored positions (too young, missing price) are skipped, not treated as zero.
          </li>
          <li>
            Delay: the price is assumed to move in a straight line from open to the {window} snapshot, so a {delay}-minute delay captures{" "}
            {Math.max(0, (1 - delay / WINDOW_MINUTES[window]) * 100).toFixed(2)}% of each move.
          </li>
          <li>
            Costs: fee {fee}% and slippage {slippage}%, each charged on entry and on exit, so {(2 * (fee + slippage)).toFixed(2)} percentage points per position.
          </li>
          <li>{a.startingBalance ? `Currency figures are derived only from the starting balance you typed (${a.startingBalance}) and are simulated.` : "No starting balance typed, so no currency figure is shown."}</li>
        </ul>
      </div>

      <div className="filters">
        <div>
          <label htmlFor="s-trader">Trader</label>
          <select id="s-trader" value={trader} onChange={(e) => setTrader(e.target.value)}>
            <option value="">Choose a trader</option>
            {board.state === "ok" &&
              [...board.data.rows]
                .sort((x, y) => x.auditedRank - y.auditedRank)
                .map((r) => (
                  <option key={r.identity.traderId} value={r.identity.traderId}>
                    {r.identity.name} ({r.audit.band}, {r.audit.score.toFixed(0)})
                  </option>
                ))}
          </select>
        </div>
        <WindowToggle value={window} onChange={setWindow} />
        <div className="field">
          <label htmlFor="s-alloc">Allocation per position, %</label>
          <input id="s-alloc" type="number" step="1" min={1} max={100} value={allocation} onChange={(e) => setAllocation(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="s-delay">Delay, minutes</label>
          <input id="s-delay" type="number" step="5" min={0} value={delay} onChange={(e) => setDelay(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="s-fee">Fee per side, %</label>
          <input id="s-fee" type="number" step="0.01" min={0} value={fee} onChange={(e) => setFee(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="s-slip">Slippage per side, %</label>
          <input id="s-slip" type="number" step="0.01" min={0} value={slippage} onChange={(e) => setSlippage(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="s-bal">Starting balance (optional)</label>
          <input id="s-bal" type="text" inputMode="decimal" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="none" />
        </div>
      </div>

      {errors.length > 0 && (
        <div className="state error" role="alert">
          {errors.join(" ")}
        </div>
      )}
      {!trader && <Empty message="Choose a trader to run the paper simulation." />}
      {trader && receipt.state === "loading" && <Loading what="scored positions" />}
      {trader && receipt.state === "error" && <ErrorState message={receipt.message} code={receipt.code} />}
      {receipt.state === "ok" && result && (
        <>
          <FreshnessLabel f={receipt.freshness} />
          <p>
            <a href={`/trader/${receipt.data.trader.identity.traderId}?window=${window}`}>{receipt.data.trader.identity.name}</a>{" "}
            <BandBadge band={receipt.data.trader.audit.band} /> Audit Score {receipt.data.trader.audit.score.toFixed(1)}
          </p>
          {result.copied === 0 ? (
            <Empty message={`No scored ${window} positions to copy for this trader.`} />
          ) : (
            <div className="grid grid-2">
              <section className="panel" aria-labelledby="res-h">
                <h2 id="res-h" style={{ marginTop: 0 }}>
                  Simulated result
                </h2>
                <dl className="kv">
                  <dt>Simulated return</dt>
                  <dd>
                    <Pct v={result.simulatedReturnPct} />
                  </dd>
                  {result.endingBalance !== null && (
                    <>
                      <dt>Simulated ending balance</dt>
                      <dd>{result.endingBalance.toFixed(2)} (simulated, from your typed balance)</dd>
                    </>
                  )}
                  <dt>Copied positions</dt>
                  <dd>{result.copied}</dd>
                  <dt>Win rate after costs</dt>
                  <dd>
                    <Num v={result.winRateAfterCostsPct} unit="%" digits={1} />
                  </dd>
                  <dt>Best copied position</dt>
                  <dd>
                    {result.best && (
                      <>
                        {result.best.assetLabel} {fmtDate(result.best.openAt)}, <Pct v={result.best.netReturnPct} /> after costs
                      </>
                    )}
                  </dd>
                  <dt>Worst copied position</dt>
                  <dd>
                    {result.worst && (
                      <>
                        {result.worst.assetLabel} {fmtDate(result.worst.openAt)}, <Pct v={result.worst.netReturnPct} /> after costs
                      </>
                    )}
                  </dd>
                </dl>
                <p>
                  Paper simulation only. Same assumptions as above: {allocation}% allocation, {delay} minute delay, {fee}% fee and {slippage}% slippage per side,{" "}
                  {window} snapshot returns. Not a prediction, not advice.
                </p>
              </section>
              <section className="panel" aria-labelledby="curve-h">
                <h2 id="curve-h" style={{ marginTop: 0 }}>
                  Simulated equity curve
                </h2>
                <EquityChart points={result.curve} />
              </section>
            </div>
          )}
        </>
      )}
    </>
  );
}
