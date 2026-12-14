"use client";
import { useEffect } from "react";
import { ErrorState, FreshnessLabel, Loading, fmtDate, useApi } from "@/components/ui";
import { ShareRow, Side, Signed, TraderChip, type TraderLite } from "@/components/pegasus";

interface Call {
  id: number;
  symbol: string;
  direction: "long" | "short";
  openAt: string;
  closeAt: string | null;
  ret: number | null;
  horizon: string | null;
}
interface Data {
  trader: TraderLite;
  year: number;
  facts: {
    calls: number;
    assets: number;
    longSharePct: number | null;
    winRatePct: number | null;
    medianPct: number | null;
    favourite: { symbol: string; calls: number } | null;
    best: Call | null;
    worst: Call | null;
    longestStreak: number;
    longestHoldDays: number | null;
    longestHold: Call | null;
    busiestMonth: { month: string; calls: number } | null;
    persona: { name: string; rule: string };
  };
  messages: number | null;
  truncated: boolean;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const monthName = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]}`;

function CallLine({ c }: { c: Call }) {
  return (
    <div className="small" style={{ marginTop: ".3rem" }}>
      <Side d={c.direction} /> <b className="mono">{c.symbol}</b> opened {fmtDate(c.openAt)}
      {c.horizon && <span className="muted">, measured at {c.horizon}</span>}
    </div>
  );
}

export function WrappedView({ id }: { id: string }) {
  const r = useApi<Data>(`/api/wrapped/${encodeURIComponent(id)}`);
  useEffect(() => {
    if (r.state === "ok") document.title = `${r.data.trader.name}: Wrapped ${r.data.year} - Pegasus`;
  }, [r]);
  if (r.state === "loading") return <Loading what="this trader's year" />;
  if (r.state === "error") return <ErrorState message={r.message} code={r.code} />;
  const { trader, year, facts: f } = r.data;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <>
      <div className="p-head">
        <div>
          <span className="small muted">Trader Wrapped {year}</span>
          <h1 style={{ margin: ".3rem 0" }}>
            <TraderChip t={trader} />
          </h1>
        </div>
        <ShareRow
          text={`${trader.name} on Pegasus Wrapped ${year}: ${f.persona.name}. ${f.calls} calls, ${f.winRatePct?.toFixed(0) ?? "n/a"}% won.`}
          url={`${origin}/wrapped/${trader.id}`}
          image={`/api/card/wrapped?id=${trader.id}`}
          file={`pegasus-wrapped-${trader.id}.png`}
        />
      </div>

      {f.calls === 0 ? (
        <div className="state">Centaur has no calls from {trader.name} this year.</div>
      ) : (
        <div className="wrapped">
          <section className="card full">
            <span className="small muted">Their {year} in one word</span>
            <div className="persona">{f.persona.name}</div>
            <div className="small muted">Pegasus rule: {f.persona.rule}.</div>
          </section>
          <section className="card">
            <span className="small muted">Calls this year</span>
            <div className="big">{f.calls}</div>
            <div className="small muted">on {f.assets} assets{r.data.messages !== null ? `, from ${r.data.messages} posts` : ""}</div>
          </section>
          <section className="card">
            <span className="small muted">Won</span>
            <div className="big">{f.winRatePct === null ? "n/a" : `${f.winRatePct.toFixed(0)}%`}</div>
            <div className="small muted">
              median call <Signed v={f.medianPct} />
            </div>
          </section>
          <section className="card">
            <span className="small muted">Went long</span>
            <div className="big">{f.longSharePct === null ? "n/a" : `${f.longSharePct.toFixed(0)}%`}</div>
            <div className="small muted">of calls, the rest short</div>
          </section>
          {f.best && (
            <section className="card wide">
              <span className="small muted">Best call</span>
              <div className="big">
                <Signed v={f.best.ret} />
              </div>
              <CallLine c={f.best} />
            </section>
          )}
          {f.worst && (
            <section className="card wide">
              <span className="small muted">Worst call</span>
              <div className="big">
                <Signed v={f.worst.ret} />
              </div>
              <CallLine c={f.worst} />
            </section>
          )}
          {f.favourite && (
            <section className="card">
              <span className="small muted">Favourite asset</span>
              <div className="big">{f.favourite.symbol}</div>
              <div className="small muted">{f.favourite.calls} calls on it</div>
            </section>
          )}
          <section className="card">
            <span className="small muted">Longest winning streak</span>
            <div className="big">{f.longestStreak}</div>
            <div className="small muted">calls in a row that made money</div>
          </section>
          {f.longestHold && (
            <section className="card">
              <span className="small muted">Longest hold</span>
              <div className="big">{f.longestHoldDays}d</div>
              <div className="small muted">
                {f.longestHold.symbol} {f.longestHold.direction}, {f.longestHold.closeAt ? "closed" : "still open"}
              </div>
            </section>
          )}
          {f.busiestMonth && (
            <section className="card full">
              <span className="small muted">Busiest month</span>
              <div className="big" style={{ fontSize: "1.6rem" }}>
                {monthName(f.busiestMonth.month)}, {f.busiestMonth.calls} calls
              </div>
            </section>
          )}
        </div>
      )}
      {r.data.truncated && <p className="p-note">This trader made more calls than Pegasus reads at once. Figures cover the first 1,000 this year.</p>}
      <p className="p-note">
        Each call is scored at its 30D snapshot, or 7D if 30D is not ready yet. Calls younger than 7 days are counted but not scored. Centaur sees only the trades a trader shared, so this is not a full trading record.
      </p>
      <div style={{ marginTop: ".6rem" }}>
        <FreshnessLabel f={r.freshness} note="Calls, returns and posts are Centaur data. The persona, streak and hold length are Pegasus computations." />
      </div>
    </>
  );
}
