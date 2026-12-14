"use client";
import { useMemo, useState } from "react";
import type { Band, FlagCode } from "@/lib/audit/score";
import type { LeaderboardData, LeaderboardRow } from "@/lib/data/types";
import { Avatar, BandBadge, Empty, ErrorState, FreshnessLabel, Loading, Num, Pct, Ratio, useApi } from "@/components/ui";

type Mode = "headline" | "audited";
type Win = "1D" | "7D" | "30D";

const BAND_VAR: Record<Band, string> = { Pass: "var(--pass)", Caution: "var(--caution)", Fail: "var(--fail)" };
const REASON_LABEL: Record<FlagCode, string> = {
  small_sample: "Too few scored calls",
  low_coverage: "Most calls never scored",
  outlier_dependence: "A few big wins carry it",
  one_direction: "Only ever long or short",
  single_asset: "One asset carries it",
  negative_median: "Typical call loses",
  window_contradiction: "Windows disagree",
  evidence_weak: "Weak source evidence",
  low_win_rate: "Low win rate",
  negative_sharpe: "Gains do not cover swings",
} as Record<FlagCode, string>;

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};

export default function LeaderboardPage() {
  const [window, setWindow] = useState<Win>("30D");
  const [platform, setPlatform] = useState<"" | "X" | "TELEGRAM">("");
  const [mode, setMode] = useState<Mode>("audited");
  const [bias, setBias] = useState("");
  const [asset, setAsset] = useState("");
  const [minScored, setMinScored] = useState(3);
  const [passOnly, setPassOnly] = useState(false);
  const [flip, setFlip] = useState(0);

  const res = useApi<LeaderboardData>(`/api/leaderboard?window=${window}${platform ? `&platform=${platform}` : ""}`);
  const all = res.state === "ok" ? res.data.rows : [];

  const rows = useMemo(() => {
    const scored = (r: LeaderboardRow) => r.input.windows[window].scored ?? r.rankingScored ?? 0;
    return all
      .filter((r) => (!bias || r.directionLabel === bias) && (!asset || String(r.topAsset?.id) === asset) && scored(r) >= minScored && (!passOnly || r.audit.band === "Pass"))
      .sort((a, b) => (mode === "headline" ? a.headlineRank - b.headlineRank : a.auditedRank - b.auditedRank));
  }, [all, bias, asset, minScored, passOnly, mode, window]);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setFlip((x) => x + 1);
  };

  return (
    <>
      <h1 className="sr-only">Audited leaderboard</h1>
      {res.state === "loading" && <Loading what="rankings and trader stats" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && (
        <div className="bento">
          <Overview data={res.data} window={window} setWindow={setWindow} />
          <RankShift rows={all} window={window} />
          <WhyDrop rows={all} window={window} />

          <section className="card" aria-labelledby="lb-title">
            <div className="card-head">
              <h2 id="lb-title">Leaderboard</h2>
              <div className="seg" role="group" aria-label="Rank by">
                <button type="button" aria-pressed={mode === "headline"} onClick={() => switchMode("headline")}>
                  Rank by return
                </button>
                <button type="button" aria-pressed={mode === "audited"} onClick={() => switchMode("audited")}>
                  Rank by trust
                </button>
              </div>
            </div>
            <div className="filters" style={{ margin: "0 .2rem .7rem" }}>
              <div>
                <label htmlFor="f-platform">Platform</label>
                <select id="f-platform" value={platform} onChange={(e) => setPlatform(e.target.value as "" | "X" | "TELEGRAM")}>
                  <option value="">All</option>
                  <option value="X">X</option>
                  <option value="TELEGRAM">Telegram</option>
                </select>
              </div>
              <div>
                <label htmlFor="f-bias">Direction bias</label>
                <select id="f-bias" value={bias} onChange={(e) => setBias(e.target.value)}>
                  <option value="">Any</option>
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                  <option value="neutral">Neutral</option>
                </select>
              </div>
              <div>
                <label htmlFor="f-asset">Asset focus</label>
                <select id="f-asset" value={asset} onChange={(e) => setAsset(e.target.value)}>
                  <option value="">Any</option>
                  {res.data.assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.symbol}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="f-min">Min scored calls</label>
                <input id="f-min" type="number" min={0} max={500} value={minScored} onChange={(e) => setMinScored(Math.max(0, Number(e.target.value) || 0))} />
              </div>
              <label className="check" htmlFor="f-pass">
                <input id="f-pass" type="checkbox" checked={passOnly} onChange={(e) => setPassOnly(e.target.checked)} />
                Pass only
              </label>
            </div>
            {rows.length === 0 ? (
              <Empty message="No traders match these filters. Lower the minimum scored calls or clear a filter." />
            ) : (
              <LeaderTable rows={rows} mode={mode} window={window} flip={flip} />
            )}
            <div style={{ padding: "0 .2rem" }}>
              <FreshnessLabel f={res.freshness} />
              {res.data.completeness && (
                <p className="small muted">
                  {res.data.completeness.matchedTraders} traders matched, {res.data.completeness.qualifiedTraders} had at least 3 scored calls, and Centaur
                  returned the top {res.data.completeness.returned} by mean {window} return (POST /v2/traders/rankings/query, maximum 50). Showing{" "}
                  {rows.length} after filters.
                  {res.data.missingTraderIds.length > 0 && ` ${res.data.missingTraderIds.length} ranked traders had no stats and are left out.`}
                </p>
              )}
            </div>
          </section>

          <ByAsset rows={all} onPick={(id) => setAsset(String(id))} />
        </div>
      )}
    </>
  );
}

/* ------------------------------ Overview ------------------------------ */

function Overview({ data, window, setWindow }: { data: LeaderboardData; window: Win; setWindow: (w: Win) => void }) {
  const rows = data.rows;
  const n = rows.length;
  const count = (b: Band) => rows.filter((r) => r.audit.band === b).length;
  const pass = count("Pass");
  const byAudited = [...rows].sort((a, b) => a.auditedRank - b.auditedRank);
  const medScore = median(rows.map((r) => r.audit.score));
  const shifts = rows.map((r) => r.auditedRank - r.headlineRank);
  const rose = shifts.filter((d) => d < 0).length;
  const fell = shifts.filter((d) => d > 0).length;
  const meanMove = n ? shifts.reduce((s, d) => s + Math.abs(d), 0) / n : 0;
  const medCov = median(rows.map((r) => r.input.windows[window].coverageRatio).filter((x): x is number => typeof x === "number"));
  const fall = [...rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0];

  return (
    <section className="card full" aria-labelledby="ov-title">
      <div className="card-head">
        <h2 id="ov-title">Audit overview</h2>
        <div style={{ display: "flex", alignItems: "center", gap: ".8rem", flexWrap: "wrap" }}>
          <span className="meta">Centaur&apos;s top {n} by mean return, re-scored out of 100.</span>
          <div className="seg" role="group" aria-label="Window">
            {(["1D", "7D", "30D"] as const).map((w) => (
              <button key={w} type="button" aria-pressed={window === w} onClick={() => setWindow(w)}>
                {w}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="tiles">
        <div className="tile">
          <div className="k">Traders that pass, {window}</div>
          <div className="v xl">
            {pass}
            <span className="muted" style={{ fontSize: "1rem", fontWeight: 400 }}>
              {" "}
              of {n}
            </span>
          </div>
          <span className={`chip ${pass / Math.max(1, n) >= 0.3 ? "up" : "down"}`}>{n ? Math.round((pass / n) * 100) : 0}% pass</span>{" "}
          <span className="d">
            Caution {count("Caution")}, Fail {count("Fail")}
          </span>
        </div>
        <div className="tile">
          <div className="k">Median Audit Score</div>
          <div className="v">{medScore === null ? "-" : medScore.toFixed(1)}</div>
          <div className="dots" aria-hidden="true">
            {byAudited.map((r) => (
              <i key={r.identity.traderId} style={{ background: BAND_VAR[r.audit.band] }} title={`${r.identity.name}: ${r.audit.band}`} />
            ))}
          </div>
          <div className="d">One dot per trader, best audited first</div>
        </div>
        <div className="tile">
          <div className="k">Average rank move</div>
          <div className="v">{meanMove.toFixed(1)} places</div>
          <div className="meter" aria-hidden="true">
            <b style={{ flex: Math.max(rose, 0.0001), background: "var(--long)" }} />
            <b style={{ flex: Math.max(n - rose - fell, 0.0001), background: "var(--rule-strong)" }} />
            <b style={{ flex: Math.max(fell, 0.0001), background: "var(--short)" }} />
          </div>
          <div className="d">
            {rose} rose, {fell} fell, {n - rose - fell} held
          </div>
        </div>
        <div className="tile">
          <div className="k">Median coverage, {window}</div>
          <div className="v">{medCov === null ? "-" : `${Math.round(medCov * 100)}%`}</div>
          <div className="d">Share of each trader&apos;s calls that Centaur could score</div>
        </div>
        <div className="tile">
          <div className="k">Biggest fall</div>
          {fall && fall.auditedRank > fall.headlineRank ? (
            <>
              <div className="v" style={{ color: "var(--short)" }}>
                -{fall.auditedRank - fall.headlineRank}
              </div>
              <div className="d">
                <a href={`/trader/${fall.identity.traderId}?window=${window}`}>{fall.identity.name}</a>: #{fall.headlineRank} by return, #{fall.auditedRank} by
                trust
              </div>
            </>
          ) : (
            <>
              <div className="v">0</div>
              <div className="d">No trader drops this window</div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ Rank shift chart ------------------------------ */

function RankShift({ rows, window }: { rows: LeaderboardRow[]; window: Win }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = rows.length;
  const fall = [...rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0];
  const focus = hover ?? (fall && fall.auditedRank > fall.headlineRank ? fall.identity.traderId : null);
  const W = 800;
  const rowH = 11;
  const top = 26;
  const H = top + Math.max(1, n) * rowH + 18;
  const xL = 70;
  const xR = W - 70;
  const y = (rank: number) => top + (rank - 1) * rowH + rowH / 2;
  const f = rows.find((r) => r.identity.traderId === focus);

  return (
    <section className="card" aria-labelledby="rs-title">
      <div className="card-head">
        <h2 id="rs-title">Rank by return against rank by trust, {window}</h2>
        <div className="legend" aria-hidden="true">
          <span>
            <i style={{ background: "var(--pass)" }} /> Pass
          </span>
          <span>
            <i style={{ background: "var(--caution)" }} /> Caution
          </span>
          <span>
            <i style={{ background: "var(--fail)" }} /> Fail
          </span>
        </div>
      </div>
      <div className="well" style={{ padding: ".4rem", overflowX: "auto" }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", minWidth: 540, height: "auto", display: "block" }} role="img" aria-label={`Slope chart of ${n} traders from rank by return (Centaur mean return) on the left to rank by trust (Audit Score) on the right.`}>
          <text x={xL} y={14} textAnchor="middle" style={{ fill: "var(--quiet)", fontSize: 11 }}>
            By return
          </text>
          <text x={xR} y={14} textAnchor="middle" style={{ fill: "var(--quiet)", fontSize: 11 }}>
            By trust
          </text>
          {Array.from({ length: Math.ceil(n / 5) }, (_, i) => i * 5 + 1).map((r) => (
            <g key={r}>
              <line x1={xL} x2={xR} y1={y(r)} y2={y(r)} style={{ stroke: "var(--rule)" }} strokeDasharray="2 4" />
              <text x={xL - 12} y={y(r)} dy="0.35em" textAnchor="end" style={{ fill: "var(--quiet)", fontSize: 10, fontFamily: "var(--mono)" }}>
                #{r}
              </text>
              <text x={xR + 12} y={y(r)} dy="0.35em" style={{ fill: "var(--quiet)", fontSize: 10, fontFamily: "var(--mono)" }}>
                #{r}
              </text>
            </g>
          ))}
          {rows.map((r) => {
            const on = r.identity.traderId === focus;
            return (
              <g
                key={r.identity.traderId}
                onMouseEnter={() => setHover(r.identity.traderId)}
                onMouseLeave={() => setHover(null)}
                style={{ cursor: "pointer" }}
                onClick={() => (location.href = `/trader/${r.identity.traderId}?window=${window}`)}
              >
                <line x1={xL} x2={xR} y1={y(r.headlineRank)} y2={y(r.auditedRank)} style={{ stroke: "transparent" }} strokeWidth={8} />
                <line
                  x1={xL}
                  x2={xR}
                  y1={y(r.headlineRank)}
                  y2={y(r.auditedRank)}
                  style={{ stroke: BAND_VAR[r.audit.band] }}
                  strokeWidth={on ? 2.6 : 1.3}
                  strokeOpacity={focus === null || on ? 0.95 : 0.28}
                />
                <circle cx={xL} cy={y(r.headlineRank)} r={on ? 3.5 : 2.2} style={{ fill: BAND_VAR[r.audit.band] }} />
                <circle cx={xR} cy={y(r.auditedRank)} r={on ? 3.5 : 2.2} style={{ fill: BAND_VAR[r.audit.band] }} />
              </g>
            );
          })}
          {f && (
            <g pointerEvents="none">
              <rect x={W / 2 - 190} y={(y(f.headlineRank) + y(f.auditedRank)) / 2 - 13} width={380} height={22} rx={4} style={{ fill: "var(--slab)", stroke: "var(--rule-strong)" }} />
              <text x={W / 2} y={(y(f.headlineRank) + y(f.auditedRank)) / 2 - 2} dy="0.35em" textAnchor="middle" style={{ fill: "var(--text)", fontSize: 11.5, fontFamily: "var(--mono)" }}>
                {f.identity.name.slice(0, 18)}: #{f.headlineRank} by return, #{f.auditedRank} by trust, {f.audit.band}
              </text>
            </g>
          )}
        </svg>
      </div>
      <p className="small muted" style={{ margin: ".5rem .2rem 0" }}>
        Left: Centaur&apos;s top {n} traders by mean return. Right: the same traders ranked by Audit Score, how far each record can be trusted. A
        falling line means the return looks better than the record behind it. Hover a line to name it, click to open the receipt.
      </p>
    </section>
  );
}

/* ------------------------------ Why scores drop ------------------------------ */

function WhyDrop({ rows, window }: { rows: LeaderboardRow[]; window: Win }) {
  const counts = new Map<FlagCode, number>();
  for (const r of rows) for (const c of r.verdict.reasons) counts.set(c, (counts.get(c) ?? 0) + 1);
  const list = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const clean = rows.filter((r) => r.verdict.reasons.length === 0).length;
  const flagged = rows.length - clean;
  const max = Math.max(1, ...list.map(([, v]) => v));
  const top = list[0];
  return (
    <section className="card" aria-labelledby="wd-title">
      <div className="card-head">
        <h2 id="wd-title">Why scores drop</h2>
        <span className="meta">{window}</span>
      </div>
      <div className="tiles two">
        <div className="tile">
          <div className="k">Clean records</div>
          <div className="v" style={{ color: "var(--pass)" }}>
            {clean}
          </div>
          <div className="d">no downgrade fired</div>
        </div>
        <div className="tile">
          <div className="k">Downgraded</div>
          <div className="v" style={{ color: "var(--fail)" }}>
            {flagged}
          </div>
          <div className="d">at least one reason</div>
        </div>
      </div>
      <p className="small" style={{ margin: ".7rem .2rem" }}>
        {top ? `${REASON_LABEL[top[0]] ?? top[0]} is the most common reason, on ${top[1]} of ${rows.length} traders.` : "No trader was downgraded this window."}
      </p>
      <div className="barlist" style={{ padding: "0 .2rem .2rem" }}>
        {list.map(([code, v]) => (
          <div className="barrow" key={code}>
            <div className="top">
              <span>
                {REASON_LABEL[code] ?? code}
                <span className="x">x{v}</span>
              </span>
              <span className="val muted">{Math.round((v / Math.max(1, rows.length)) * 100)}%</span>
            </div>
            <div className="track">
              <b style={{ left: 0, width: `${(v / max) * 100}%`, background: "var(--short)" }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ------------------------------ By asset focus ------------------------------ */

function ByAsset({ rows, onPick }: { rows: LeaderboardRow[]; onPick: (id: number) => void }) {
  const groups = new Map<number, { symbol: string; scores: number[]; pass: number }>();
  for (const r of rows) {
    if (!r.topAsset) continue;
    const g = groups.get(r.topAsset.id) ?? { symbol: r.topAsset.symbol, scores: [], pass: 0 };
    g.scores.push(r.audit.score);
    if (r.audit.band === "Pass") g.pass++;
    groups.set(r.topAsset.id, g);
  }
  const list = [...groups.entries()]
    .map(([id, g]) => ({ id, ...g, mean: g.scores.reduce((a, b) => a + b, 0) / g.scores.length }))
    .sort((a, b) => b.scores.length - a.scores.length || b.mean - a.mean)
    .slice(0, 7);
  const best = [...list].sort((a, b) => b.mean - a.mean)[0];
  const worst = [...list].sort((a, b) => a.mean - b.mean)[0];
  return (
    <section className="card" aria-labelledby="ba-title">
      <div className="card-head">
        <h2 id="ba-title">By asset focus</h2>
        <span className="meta">mean Audit Score</span>
      </div>
      <div className="barlist" style={{ padding: "0 .2rem" }}>
        {list.map((g) => (
          <button
            key={g.id}
            type="button"
            className="barrow"
            onClick={() => onPick(g.id)}
            style={{ background: "none", border: 0, padding: 0, font: "inherit", color: "inherit", textAlign: "left", cursor: "pointer" }}
            aria-label={`Filter the leaderboard to ${g.symbol} traders`}
          >
            <div className="top">
              <span>
                <span className="mono">{g.symbol}</span>
                <span className="x">
                  {g.scores.length} traders, {g.pass} pass
                </span>
              </span>
              <span className="val">{g.mean.toFixed(1)}</span>
            </div>
            <div className="track">
              <b style={{ left: 0, width: `${g.mean}%`, background: g.mean >= 65 ? "var(--pass)" : g.mean >= 45 ? "var(--caution)" : "var(--fail)" }} />
            </div>
          </button>
        ))}
      </div>
      {best && worst && best.id !== worst.id && (
        <p className="small muted" style={{ margin: ".8rem .2rem 0" }}>
          Traders focused on {best.symbol} audit best, those on {worst.symbol} worst. Click an asset to filter the table.
        </p>
      )}
    </section>
  );
}

/* ------------------------------ Table ------------------------------ */

function LeaderTable({ rows, mode, window, flip }: { rows: LeaderboardRow[]; mode: Mode; window: Win; flip: number }) {
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">
          Sorted by {mode === "headline" ? "return (Centaur mean return)" : "trust (Audit Score)"}, {window} window
        </caption>
        <thead>
          <tr>
            <th scope="col" className="num">#</th>
            <th scope="col">Trader</th>
            <th scope="col" className="num">Score</th>
            <th scope="col">Band</th>
            <th scope="col" className="num">Move</th>
            <th scope="col" className="num">Mean {window}</th>
            <th scope="col" className="num hide-sm">Median</th>
            <th scope="col" className="num hide-sm">Win rate</th>
            <th scope="col" className="num">Scored</th>
            <th scope="col" className="num hide-sm">Coverage</th>
            <th scope="col" className="hide-sm">Bias</th>
            <th scope="col" className="hide-sm">Focus</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const w = r.input.windows[window];
            const delta = r.headlineRank - r.auditedRank;
            const moved = flip > 0 && delta !== 0;
            return (
              <tr key={`${r.identity.traderId}-${flip}`} className={moved ? "moved" : undefined}>
                <td className="num muted">{mode === "headline" ? r.headlineRank : r.auditedRank}</td>
                <td>
                  <span className="who">
                    <Avatar name={r.identity.name} url={r.identity.avatarUrl} />
                    <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.2 }}>
                      <a href={`/trader/${r.identity.traderId}?window=${window}`}>{r.identity.name}</a>
                      <span className="handle">
                        {r.identity.handle ? `@${r.identity.handle}` : ""} {r.identity.platform === "TELEGRAM" ? "Telegram" : r.identity.platform ?? ""}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="num score">{r.audit.score.toFixed(1)}</td>
                <td>
                  <BandBadge band={r.audit.band} />
                </td>
                <td className="num">
                  {delta === 0 ? (
                    <span className="muted">0</span>
                  ) : (
                    <span className={delta > 0 ? "rank-up" : "rank-down"} title={`#${r.headlineRank} by return, #${r.auditedRank} by trust`}>
                      {delta > 0 ? "+" : "-"}
                      {Math.abs(delta)}
                    </span>
                  )}
                </td>
                <td className="num">
                  <Pct v={r.headlineValue} />
                </td>
                <td className="num hide-sm">
                  <Pct v={w.medianReturnPct} />
                </td>
                <td className="num hide-sm">
                  <Num v={w.winRatePct} unit="%" digits={1} />
                </td>
                <td className="num">
                  <Num v={w.scored} digits={0} />
                </td>
                <td className="num hide-sm">
                  <Ratio v={w.coverageRatio} />
                </td>
                <td className="hide-sm">{r.directionLabel ?? <Num v={null} />}</td>
                <td className="hide-sm">
                  {r.topAsset ? (
                    <>
                      <span className="mono">{r.topAsset.symbol}</span> <span className="muted small">{r.input.topAssetSharePct?.toFixed(0)}%</span>
                    </>
                  ) : (
                    <Num v={null} />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
