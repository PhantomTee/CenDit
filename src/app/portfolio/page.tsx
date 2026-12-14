"use client";
import { useEffect, useState } from "react";
import { Empty, ErrorState, FreshnessLabel, Loading, fmtTime, useApi } from "@/components/ui";
import { PageHead, ShareRow, Side, Signed, SplitBar, TraderChip, type TraderLite } from "@/components/pegasus";

type Stance = "agree" | "against" | "split" | "quiet";
interface Holding {
  ref: string;
  asset: { id: number; symbol: string; name: string };
  longTraders: number;
  shortTraders: number;
  openPositions: number;
  partial: boolean;
  stance: Stance;
  longHolders: TraderLite[];
  shortHolders: TraderLite[];
  callers: (TraderLite & { winRatePct: number | null; medianPct: number | null; calls: number })[];
  history: { longCalls: number; longMedianPct: number | null; shortCalls: number; shortMedianPct: number | null };
  recent: { traderName: string; type: string; direction: "long" | "short"; at: string; url: string | null }[];
}
interface Data {
  holdings: Holding[];
  missing: string[];
  summary: string;
  counts: Record<Stance, number>;
}

const STANCE_TEXT: Record<Stance, string> = {
  agree: "Traders lean your way",
  against: "Traders lean the other way",
  split: "Traders are split",
  quiet: "Nobody tracked holds it",
};
const EXAMPLES = ["BTC ETH SOL", "NVDA TSLA AAPL", "BTC SOL HYPE DOGE"];

export default function PortfolioPage() {
  const [text, setText] = useState("");
  const [query, setQuery] = useState<string | null>(null);
  useEffect(() => {
    const h = new URLSearchParams(window.location.search).get("h");
    if (h) {
      setText(h.replace(/,/g, " "));
      setQuery(h);
    }
  }, []);
  const run = (v: string) => {
    const clean = v.trim().split(/[\s,;]+/).filter(Boolean).join(",");
    if (!clean) return;
    setQuery(clean);
    window.history.replaceState(null, "", `/portfolio?h=${encodeURIComponent(clean)}`);
  };
  const r = useApi<Data>(query ? `/api/portfolio?h=${encodeURIComponent(query)}` : null);

  return (
    <>
      <PageHead
        title="Portfolio Check"
        lede="Type what you hold. See which tracked traders hold it now, which side they are on, and how their past calls on it went. You are assumed to be long each holding."
      />
      <form
        className="p-input"
        onSubmit={(e) => {
          e.preventDefault();
          run(text);
        }}
      >
        <label htmlFor="holdings" className="sr-only">
          Your holdings
        </label>
        <input id="holdings" type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Tickers, for example BTC ETH SOL NVDA" autoComplete="off" maxLength={200} />
        <button className="btn primary" type="submit">
          Check my portfolio
        </button>
      </form>
      <div className="p-examples">
        Try
        {EXAMPLES.map((x) => (
          <button
            key={x}
            type="button"
            onClick={() => {
              setText(x);
              run(x);
            }}
          >
            {x}
          </button>
        ))}
      </div>

      {!query && <Empty message="Up to 12 tickers. Stocks, crypto and commodities that Centaur tracks all work." />}
      {query && r.state === "loading" && <Loading what="positioning for your holdings" />}
      {query && r.state === "error" && <ErrorState message={r.message} code={r.code} />}
      {query && r.state === "ok" && (
        <>
          {r.data.holdings.length === 0 ? (
            <Empty message={`Centaur has no asset matching ${r.data.missing.join(", ") || "those tickers"}. Check the spelling or try the full name.`} />
          ) : (
            <>
              <div className="verdict" style={{ borderLeftColor: "var(--signal)", marginBottom: ".9rem" }}>
                <div className="head">{r.data.summary}</div>
                <div className="small muted" style={{ marginTop: ".3rem" }}>
                  &quot;Lean your way&quot; means at least twice as many tracked traders hold it long as short right now. This is a Pegasus rule on Centaur positioning, not advice.
                </div>
                <ShareRow
                  text={`Pegasus Portfolio Check: ${r.data.summary}`}
                  url={`${typeof window !== "undefined" ? window.location.origin : ""}/portfolio?h=${encodeURIComponent(query)}`}
                  image={`/api/card/portfolio?h=${encodeURIComponent(query)}`}
                  file="pegasus-portfolio.png"
                />
              </div>
              {r.data.missing.length > 0 && (
                <div className="banner" role="status" style={{ marginBottom: ".8rem" }}>
                  Not found on Centaur: {r.data.missing.join(", ")}.
                </div>
              )}
              <div className="holdings">
                {r.data.holdings.map((h) => (
                  <HoldingCard key={h.asset.id} h={h} />
                ))}
              </div>
            </>
          )}
          <div style={{ marginTop: "1rem" }}>
            <FreshnessLabel
              f={r.freshness}
              note="Holders and sides come from Centaur open positions, totals from Centaur positioning. Past calls are positions opened in the last 180 days, measured at their 30D snapshot."
            />
          </div>
        </>
      )}
    </>
  );
}

function HoldingCard({ h }: { h: Holding }) {
  return (
    <section className="card holding" aria-label={`${h.asset.symbol} holding`}>
      <div className="card-head" style={{ alignItems: "flex-start" }}>
        <div>
          <div className="sym">{h.asset.symbol}</div>
          <div className="small muted">{h.asset.name}</div>
        </div>
        <span className={`stance ${h.stance}`}>{STANCE_TEXT[h.stance]}</span>
      </div>
      <SplitBar long={h.longTraders} short={h.shortTraders} label={`${h.longTraders} traders long, ${h.shortTraders} short`} />
      <div className="small muted" style={{ marginTop: ".2rem" }}>
        Traders with an open position. {h.openPositions} open positions in total{h.partial ? ", traders counted from the latest 400" : ""}.
      </div>

      <div className="tiles two" style={{ marginTop: ".7rem" }}>
        <div className="tile">
          <div className="k">Long calls, median 30D</div>
          <div className="v" style={{ fontSize: "1.15rem" }}>
            <Signed v={h.history.longMedianPct} />
          </div>
          <div className="d">{h.history.longCalls} scored calls</div>
        </div>
        <div className="tile">
          <div className="k">Short calls, median 30D</div>
          <div className="v" style={{ fontSize: "1.15rem" }}>
            <Signed v={h.history.shortMedianPct} />
          </div>
          <div className="d">{h.history.shortCalls} scored calls</div>
        </div>
      </div>

      <div className="people">
        {h.callers.length > 0 && (
          <>
            <h3>Best record on {h.asset.symbol}, by 30D win rate</h3>
            {h.callers.map((c) => (
              <TraderChip key={c.id} t={c} sub={`${c.winRatePct?.toFixed(0) ?? "n/a"}% wins over ${c.calls} calls`} />
            ))}
          </>
        )}
        {h.longHolders.length > 0 && (
          <>
            <h3>Holding it long now</h3>
            {h.longHolders.slice(0, 3).map((t) => (
              <TraderChip key={t.id} t={t} />
            ))}
          </>
        )}
        {h.shortHolders.length > 0 && (
          <>
            <h3>Holding it short now</h3>
            {h.shortHolders.slice(0, 3).map((t) => (
              <TraderChip key={t.id} t={t} />
            ))}
          </>
        )}
        {h.recent.length > 0 && (
          <>
            <h3>Latest trades on it</h3>
            <ul className="plain small" style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: ".25rem" }}>
              {h.recent.map((e, i) => (
                <li key={i}>
                  <Side d={e.direction} /> {e.type} by {e.traderName}, {fmtTime(e.at)}{" "}
                  {e.url && (
                    <a href={e.url} target="_blank" rel="noopener noreferrer">
                      post
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
