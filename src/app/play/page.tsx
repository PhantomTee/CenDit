"use client";
import { useEffect, useState } from "react";
import { ErrorState, FreshnessLabel, Loading, fmtDate, useApi } from "@/components/ui";
import { PageHead, Signed, TraderChip, type TraderLite } from "@/components/pegasus";

interface RoundCall {
  n: number;
  asset: { id: number; symbol: string; name: string };
  direction: "long" | "short";
  openAt: string;
  openPrice: number | null;
  quote: string | null;
  ret7d: number;
  trader: TraderLite;
  url: string | null;
}
interface Round {
  round: number;
  day: string;
  calls: RoundCall[];
  pool: number;
}
type Pick = "follow" | "fade";

/** Following wins when the call made money at 7 days; fading wins when it lost. A flat 0% counts as a loss for both. */
const won = (pick: Pick, ret: number) => (pick === "follow" ? ret > 0 : ret < 0);

export default function PlayPage() {
  const r = useApi<Round>("/api/play");
  const [picks, setPicks] = useState<Pick[]>([]);
  const [shown, setShown] = useState(false);
  const key = r.state === "ok" ? `pegasus-play-${r.data.day}` : null;

  useEffect(() => {
    if (!key) return;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]") as Pick[];
      if (Array.isArray(saved)) setPicks(saved);
    } catch {
      /* a fresh round */
    }
  }, [key]);

  if (r.state === "loading") return <Loading what="today's round" />;
  if (r.state === "error") return <ErrorState message={r.message} code={r.code} />;
  const { calls, round, day } = r.data;
  if (calls.length < 3) return <div className="state">Not enough finished calls in Centaur's recent record to build a round today.</div>;

  const i = picks.length;
  const done = i >= calls.length;
  const results = picks.map((p, k) => won(p, calls[k].ret7d));
  const score = results.filter(Boolean).length;
  const choose = (p: Pick) => {
    const next = [...picks, p];
    setPicks(next);
    setShown(true);
    if (key) localStorage.setItem(key, JSON.stringify(next));
  };
  const current = done ? null : calls[i];
  const revealing = shown && i > 0;
  const last = i > 0 ? calls[i - 1] : null;
  const grid = results.map((x) => (x ? "\u{1F7E9}" : "\u{1F7E5}")).join("");
  const shareText = `Pegasus Follow or Fade, round ${round}: ${score}/${calls.length}\n${grid}`;

  return (
    <div className="game">
      <PageHead
        title="Follow or Fade"
        lede={`Ten real calls from tracked traders, a week or more old. You see the call, not the trader. Follow if you think it made money a week later, fade if you think it lost. Round ${round}, ${fmtDate(day)}. Same round for everyone today.`}
      />
      <div className="pips" aria-label={`${i} of ${calls.length} answered`}>
        {calls.map((_, k) => (
          <i key={k} className={k < results.length ? (results[k] ? "r" : "w") : k === i ? "now" : ""} />
        ))}
      </div>

      {revealing && last && (
        <section className="card call" aria-live="polite">
          <Reveal c={last} pick={picks[i - 1]} />
          <button type="button" className="btn primary" style={{ marginTop: "1rem" }} onClick={() => setShown(false)}>
            {i < calls.length ? "Next call" : "See my score"}
          </button>
        </section>
      )}

      {!revealing && current && (
        <section className="card call">
          <div className="small muted">
            Call {current.n} of {calls.length}, opened {fmtDate(current.openAt)}
          </div>
          <div className="what">
            A tracked trader went <b className={current.direction === "long" ? "pos" : "neg"}>{current.direction}</b> on
          </div>
          <div className="sym">{current.asset.symbol}</div>
          <div className="small muted" style={{ marginTop: ".3rem" }}>
            {current.asset.name}
            {current.openPrice !== null && `, at ${current.openPrice.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${current.quote ?? ""}`}
          </div>
          <div className="choices">
            <button type="button" className="btn follow" onClick={() => choose("follow")}>
              Follow
            </button>
            <button type="button" className="btn fade" onClick={() => choose("fade")}>
              Fade
            </button>
          </div>
        </section>
      )}

      {done && !revealing && (
        <section className="card call">
          <div className="small muted">Round {round} finished</div>
          <div className="sym">
            {score}/{calls.length}
          </div>
          <div style={{ fontSize: "1.5rem", letterSpacing: "2px", margin: ".4rem 0" }} aria-hidden="true">
            {grid}
          </div>
          <p className="small muted">
            {score >= 8 ? "Better than most of the traders you judged." : score >= 5 ? "About what a coin flip gets. The calls are harder than they look." : "Fading your own instincts might be the move."} A new round starts at 00:00 UTC.
          </p>
          <button type="button" className="btn primary" onClick={() => navigator.clipboard?.writeText(`${shareText}\n${window.location.origin}/play`).catch(() => {})}>
            Copy my result
          </button>
          <h2 style={{ textAlign: "left" }}>The calls</h2>
          <div className="table-wrap" style={{ textAlign: "left" }}>
            <table>
              <thead>
                <tr>
                  <th>Call</th>
                  <th>Trader</th>
                  <th className="num">7D</th>
                  <th>You</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((c, k) => (
                  <tr key={c.n}>
                    <td>
                      <span className={c.direction === "long" ? "pos" : "neg"}>{c.direction}</span> <b className="mono">{c.asset.symbol}</b>
                    </td>
                    <td>
                      <TraderChip t={c.trader} />
                    </td>
                    <td className="num">
                      <Signed v={c.ret7d} />
                    </td>
                    <td>{results[k] ? <span className="pos">Right</span> : <span className="neg">Wrong</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <div style={{ marginTop: "1rem" }}>
        <FreshnessLabel f={r.freshness} note="Calls and 7D returns are Centaur position data. The round, the hidden trader and the score are Pegasus. A game, not advice." />
      </div>
    </div>
  );
}

function Reveal({ c, pick }: { c: RoundCall; pick: Pick }) {
  const right = won(pick, c.ret7d);
  return (
    <>
      <div className="small muted">
        You chose to {pick}. {c.direction === "long" ? "Long" : "Short"} {c.asset.symbol}, a week later:
      </div>
      <div className="sym" style={{ marginTop: ".4rem" }}>
        <Signed v={c.ret7d} />
      </div>
      <div className={`reveal ${right ? "right" : "wrong"}`}>
        <b className={right ? "pos" : "neg"}>{right ? "Right." : "Wrong."}</b> The call came from
        <div style={{ marginTop: ".4rem" }}>
          <TraderChip t={c.trader} />
        </div>
        {c.url && (
          <a className="small" href={c.url} target="_blank" rel="noopener noreferrer">
            See the original post
          </a>
        )}
      </div>
    </>
  );
}
