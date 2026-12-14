"use client";
import { useState } from "react";
import { ErrorState, FreshnessLabel, Loading, fmtDate, useApi } from "@/components/ui";
import { PageHead, PnlChart, Signed, TraderChip, type TraderLite } from "@/components/pegasus";

interface Stats {
  calls: number;
  traders: number;
  winRatePct: number | null;
  medianPct: number | null;
  totalPnl: number;
  bestPct: number | null;
  worstPct: number | null;
  maxDrawdown: number;
}
interface Data {
  params: { metric: string; top: number; horizon: string; side: string; days: number };
  periods: { pickStart: string; pickEnd: string; testStart: string; testEnd: string };
  picked: (TraderLite & { pickValue: number | null; pickCalls: number })[];
  cohort: { stats: Stats; curve: { t: string; pnl: number }[] };
  rest: { stats: Stats; curve: { t: string; pnl: number }[] };
  candidates: number;
  truncated: boolean;
}

const METRICS = [
  ["win_rate", "Win rate"],
  ["avg_return", "Average return"],
  ["median_return", "Median return"],
  ["sharpe_ratio", "Sharpe ratio"],
] as const;

function Seg<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div>
      <span className="small muted" style={{ display: "block", fontSize: ".78rem", marginBottom: ".2rem" }}>
        {label}
      </span>
      <div className="seg" role="group" aria-label={label}>
        {options.map(([v, l]) => (
          <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function BacktestPage() {
  const [metric, setMetric] = useState<string>("win_rate");
  const [top, setTop] = useState(10);
  const [horizon, setHorizon] = useState("7D");
  const [side, setSide] = useState("both");
  const [days, setDays] = useState(60);
  const r = useApi<Data>(`/api/backtest?metric=${metric}&top=${top}&horizon=${horizon}&side=${side}&days=${days}`);
  const metricLabel = METRICS.find((m) => m[0] === metric)?.[1].toLowerCase() ?? metric;

  return (
    <>
      <PageHead
        title="Copy Backtest"
        lede="What if you had copied the top traders? Pegasus picks them on one period, then replays their next calls in the period after, with $100 into each. Picking and testing never overlap, so the result is not hindsight."
      />
      <div className="filters">
        <Seg label="Pick traders by" value={metric} options={METRICS} onChange={setMetric} />
        <Seg label="How many" value={top} options={[[5, "Top 5"], [10, "Top 10"], [20, "Top 20"]] as const} onChange={setTop} />
        <Seg label="Hold each call" value={horizon} options={[["1D", "1 day"], ["7D", "7 days"], ["30D", "30 days"]] as const} onChange={setHorizon} />
        <Seg label="Copy" value={side} options={[["both", "Both sides"], ["long", "Longs"], ["short", "Shorts"]] as const} onChange={setSide} />
        <Seg label="Period length" value={days} options={[[30, "30 days"], [60, "60 days"], [90, "90 days"]] as const} onChange={setDays} />
      </div>

      {r.state === "loading" && <Loading what="rankings and the test period's positions" />}
      {r.state === "error" && <ErrorState message={r.message} code={r.code} />}
      {r.state === "ok" && <Result d={r.data} metricLabel={metricLabel} f={r.freshness} />}
    </>
  );
}

function Result({ d, metricLabel, f }: { d: Data; metricLabel: string; f: Parameters<typeof FreshnessLabel>[0]["f"] }) {
  const a = d.cohort.stats;
  const b = d.rest.stats;
  const beat = a.calls && b.calls ? a.totalPnl / a.calls - b.totalPnl / b.calls : null;
  const head =
    a.calls === 0
      ? "The picked traders made no scored calls in the test period."
      : `Copying the top ${d.params.top} by ${metricLabel} would have ${a.totalPnl >= 0 ? "made" : "lost"} $${Math.abs(a.totalPnl).toFixed(0)} over ${a.calls} calls.`;
  return (
    <>
      <div className="verdict" style={{ borderLeftColor: a.totalPnl >= 0 ? "var(--long)" : "var(--short)", marginBottom: ".9rem" }}>
        <div className="head">{head}</div>
        {beat !== null && (
          <div className="small" style={{ marginTop: ".3rem" }}>
            Per call, that is <b className={beat >= 0 ? "pos" : "neg"}>${Math.abs(beat).toFixed(2)} {beat >= 0 ? "more" : "less"}</b> than copying the 50 most active traders without the picks ({b.calls} calls, <Signed v={b.totalPnl} unit="$" digits={0} /> in total).
          </div>
        )}
        <div className="small muted" style={{ marginTop: ".3rem" }}>
          Picked on {fmtDate(d.periods.pickStart)} to {fmtDate(d.periods.pickEnd)}. Tested on calls opened {fmtDate(d.periods.testStart)} to {fmtDate(d.periods.testEnd)}.
        </div>
      </div>

      <div className="bento">
        <section className="card">
          <div className="card-head">
            <h2>Running profit, $100 per call</h2>
            <span className="meta">In the order the calls were opened</span>
          </div>
          <PnlChart a={d.cohort.curve} b={d.rest.curve} labelA={`Top ${d.params.top} picked`} labelB="The 50 most active traders, without the picks" />
        </section>
        <section className="card">
          <div className="card-head">
            <h2>Picked vs the rest</h2>
          </div>
          <table>
            <thead>
              <tr>
                <th></th>
                <th className="num">Picked</th>
                <th className="num">Active 50</th>
              </tr>
            </thead>
            <tbody>
              <Row k="Calls copied" a={a.calls} b={b.calls} />
              <Row k="Win rate" a={a.winRatePct} b={b.winRatePct} pct />
              <Row k="Median call" a={a.medianPct} b={b.medianPct} pct signed />
              <Row k="Best call" a={a.bestPct} b={b.bestPct} pct signed />
              <Row k="Worst call" a={a.worstPct} b={b.worstPct} pct signed />
              <Row k="Deepest drop" a={-a.maxDrawdown} b={-b.maxDrawdown} dollars />
            </tbody>
          </table>
          <p className="p-note">Deepest drop is the largest fall in running profit from its high point.</p>
        </section>
        <section className="card full">
          <div className="card-head">
            <h2>Who was picked</h2>
            <span className="meta">
              Top {d.params.top} of {d.candidates} ranked traders in the pick period, at least 5 scored calls each
            </span>
          </div>
          <div className="grid grid-3" style={{ gap: ".6rem" }}>
            {d.picked.map((t, i) => (
              <div key={t.id} className="tile" style={{ display: "flex", gap: ".6rem", alignItems: "center" }}>
                <span className="mono muted">{i + 1}</span>
                <TraderChip t={t} sub={`${t.pickValue?.toFixed(2) ?? "n/a"} ${metricLabel}, ${t.pickCalls} calls`} />
              </div>
            ))}
          </div>
        </section>
      </div>
      {d.truncated && <p className="p-note">Centaur had more positions than Pegasus reads in one go. The replay uses the first 1,200 per batch of traders.</p>}
      <p className="p-note">
        A replay of past calls at Centaur&apos;s fixed {d.params.horizon} return snapshot. No fees, no slippage, no sizing. Past results do not predict future ones, and this is not advice.
      </p>
      <div style={{ marginTop: ".6rem" }}>
        <FreshnessLabel f={f} note="Pick-period scores come from Centaur rankings. Test-period returns are Centaur position snapshots. The profit, curve and comparison are Pegasus computations." />
      </div>
    </>
  );
}

function Row({ k, a, b, pct, signed, dollars }: { k: string; a: number | null; b: number | null; pct?: boolean; signed?: boolean; dollars?: boolean }) {
  const cell = (v: number | null) =>
    v === null ? <span className="muted">n/a</span> : dollars ? <Signed v={v} unit="$" digits={0} /> : signed ? <Signed v={v} /> : pct ? <span className="mono">{v.toFixed(1)}%</span> : <span className="mono">{v}</span>;
  return (
    <tr>
      <td>{k}</td>
      <td className="num">{cell(a)}</td>
      <td className="num">{cell(b)}</td>
    </tr>
  );
}
