"use client";
import { useEffect, useState } from "react";
import type { ReceiptData } from "@/lib/data/types";
import { WINDOWS } from "@/lib/audit/score";
import { readWatchlist, toggleWatch } from "@/lib/watchlist";
import { ScoreBreakdown } from "./ScoreBreakdown";
import { ShareBar } from "./ShareBar";
import { Avatar, BandBadge, Empty, ErrorState, fmtDate, fmtTime, FreshnessLabel, Loading, Num, Pct, Ratio, useApi, WindowToggle } from "./ui";

const STATUS_TEXT: Record<string, string> = {
  too_young: "too young",
  missing_forward_price: "no forward price",
  missing_entry_price: "no entry price",
  zero_entry_price: "zero entry price",
  calculation_error: "calculation error",
  unavailable: "unavailable",
};

function WindowReturn({ r }: { r: { status: string; value: number | null } }) {
  if (r.status === "ready") return <Pct v={r.value} />;
  return (
    <span className="dash" title={`Not scored: ${STATUS_TEXT[r.status] ?? r.status}`}>
      {STATUS_TEXT[r.status] ?? "-"}
    </span>
  );
}

export function ReceiptView({ id, initialWindow }: { id: string; initialWindow: "1D" | "7D" | "30D" }) {
  const [window, setWindow] = useState(initialWindow);
  const res = useApi<ReceiptData>(`/api/traders/${encodeURIComponent(id)}?window=${window}`);
  const [watching, setWatching] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (res.state === "ok") setWatching(readWatchlist().some((x) => x.traderId === res.data.trader.identity.traderId && x.source === res.freshness.source));
  }, [res]);

  if (res.state === "loading") return <Loading what="the trader receipt" />;
  if (res.state === "error") return <ErrorState message={res.message} code={res.code} />;

  const d = res.data;
  const t = d.trader;
  const a = t.audit;
  const band = a.band.toLowerCase();
  const positions = showAll ? d.positions : d.positions.slice(0, 40);
  const linked = d.positions.filter((p) => p.source?.url).length;

  return (
    <>
      <p className="small">
        <a href="/">Leaderboard</a> / Receipt
      </p>
      <div className="who" style={{ gap: "1rem", flexWrap: "wrap" }}>
        <Avatar name={t.identity.name} url={t.identity.avatarUrl} large />
        <div style={{ flex: 1, minWidth: "16rem" }}>
          <h1>
            {t.identity.name} {t.identity.handle && <span className="muted small">@{t.identity.handle}</span>}
          </h1>
          <div className="small">
            {t.identity.platform === "TELEGRAM" ? "Telegram" : t.identity.platform ?? "Platform unavailable"}
            {" · "}
            Audience {t.identity.audienceCount !== null ? t.identity.audienceCount.toLocaleString("en-US") : <Num v={null} />}
            {" · "}
            {t.identity.profileUrl ? (
              <a href={t.identity.profileUrl} rel="noopener noreferrer nofollow" target="_blank">
                Profile
              </a>
            ) : (
              "No profile link"
            )}
            {" · "}Asset focus {t.topAsset?.symbol ?? "-"} · Bias {d.direction.label}
          </div>
          <div>
            {t.identity.tags.map((g) => (
              <span className="tag" key={g}>
                {g}
              </span>
            ))}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="score" style={{ fontSize: "2rem" }}>
            {a.score.toFixed(1)}
          </div>
          <BandBadge band={a.band} />
          <div style={{ marginTop: ".5rem", display: "flex", gap: ".4rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
            <button
              className="btn"
              type="button"
              aria-pressed={watching}
              onClick={() =>
                setWatching(
                  toggleWatch({
                    traderId: t.identity.traderId,
                    name: t.identity.name,
                    window,
                    scoreAtAdd: a.score,
                    bandAtAdd: a.band,
                    addedAt: new Date().toISOString(),
                    source: res.freshness.source,
                  }),
                )
              }
            >
              {watching ? "On watchlist" : "Add to watchlist"}
            </button>
            <a className="btn" href={`/simulator?trader=${t.identity.traderId}&window=${window}`}>
              Paper copy
            </a>
            <a className="btn" href={`/compare?ids=${t.identity.traderId}`}>
              Compare
            </a>
          </div>
        </div>
      </div>

      <div className="filters">
        <WindowToggle value={window} onChange={setWindow} label="Audit window" />
      </div>
      <FreshnessLabel f={res.freshness} />

      <section aria-labelledby="verdict-h" className={`verdict ${band}`}>
        <h2 id="verdict-h" className="head" style={{ margin: 0 }}>
          {t.verdict.headline}
        </h2>
        {t.verdict.sentences.map((s) => (
          <p key={s}>{s}</p>
        ))}
        <p className="small muted">Verdict generated by fixed rules from the score components below. No language model wrote it.</p>
      </section>

      <ShareBar trader={t} window={window} sample={res.freshness.source === "sample"} />

      <div className="grid grid-2" style={{ marginTop: "1rem" }}>
        <ScoreBreakdown audit={a} />
        <div className="grid" style={{ alignContent: "start" }}>
          <section className="panel" aria-labelledby="cons-h">
            <h2 id="cons-h" style={{ marginTop: 0 }}>
              Consistency across windows
            </h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">GET /v2/traders/stats</th>
                    {WINDOWS.map((w) => (
                      <th scope="col" className="num" key={w}>
                        {w}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(
                    [
                      ["Average return", (w: (typeof d.windowsRaw)["1D"]) => <Pct v={w.averageReturnPercentage} />],
                      ["Median return", (w: (typeof d.windowsRaw)["1D"]) => <Pct v={w.medianReturnPercentage} />],
                      ["Win rate", (w: (typeof d.windowsRaw)["1D"]) => <Num v={w.winRatePercentage} unit="%" digits={1} />],
                      ["Sharpe ratio", (w: (typeof d.windowsRaw)["1D"]) => <Num v={w.sharpeRatio} />],
                      ["Positions", (w: (typeof d.windowsRaw)["1D"]) => <Num v={w.positionsCount} digits={0} />],
                      ["Sampled", (w: (typeof d.windowsRaw)["1D"]) => <Num v={w.sampled} digits={0} />],
                      ["Scored", (w: (typeof d.windowsRaw)["1D"]) => <Num v={w.scored} digits={0} />],
                      ["Coverage", (w: (typeof d.windowsRaw)["1D"]) => <Ratio v={w.ratio} />],
                    ] as const
                  ).map(([label, cell]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {WINDOWS.map((w) => (
                        <td className="num" key={w}>
                          {cell(d.windowsRaw[w])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={d.contradiction ? "fired small" : "small muted"}>
              {d.contradiction ?? "No contradiction: windows with at least 3 scored positions agree in median sign."}
            </p>
          </section>

          <section className="panel" aria-labelledby="conc-h">
            <h2 id="conc-h" style={{ marginTop: 0 }}>
              Concentration and bias
            </h2>
            <dl className="kv">
              <dt>Top asset share</dt>
              <dd>
                {d.assetFocus[0] ? `${d.assetFocus[0].asset?.symbol ?? "#"} ${d.assetFocus[0].sharePercentage.toFixed(1)}%` : <Num v={null} />}
                {t.input.topAssetSharePct !== null && t.input.topAssetSharePct > 70 && <span className="fired"> single-asset dependence</span>}
              </dd>
              <dt>Distinct assets</dt>
              <dd>{d.assetFocus.length || <Num v={null} />}</dd>
              <dt>Long / short</dt>
              <dd>
                {d.direction.longCount} long ({d.direction.longPercentage?.toFixed(1) ?? "-"}%), {d.direction.shortCount} short (
                {d.direction.shortPercentage?.toFixed(1) ?? "-"}%)
                {a.flags.includes("one_direction") && <span className="fired"> one-direction record</span>}
              </dd>
            </dl>
            {a.flags.includes("one_direction") && (
              <p className="small">This record is inseparable from market direction in this window: a rising market alone would produce most of it.</p>
            )}
            <p className="small muted">
              Asset focus: {d.assetFocus.slice(0, 6).map((f) => `${f.asset?.symbol ?? "#"} ${f.sharePercentage.toFixed(0)}%`).join(", ") || "unavailable"}. From
              assetFocus and directionBias in GET /v2/traders/stats.
            </p>
          </section>

          <section className="panel" aria-labelledby="ev-h">
            <h2 id="ev-h" style={{ marginTop: 0 }}>
              Evidence quality
            </h2>
            {t.input.evidence ? (
              <dl className="kv">
                <dt>Events counted</dt>
                <dd>
                  {t.input.evidence.total} {t.evidenceSource === "batched" ? "(batched GET /v2/events read shared with the leaderboard)" : "(GET /v2/events for this trader)"}
                </dd>
                <dt>Explicit, with source</dt>
                <dd>{t.input.evidence.explicitWithSource}</dd>
                <dt>Assumed</dt>
                <dd>{t.input.evidence.assumed} - Centaur inferred the action, the trader did not state it.</dd>
                <dt>Retrospective</dt>
                <dd>{t.input.evidence.retrospective} - recorded after the fact.</dd>
                <dt>Auto-generated</dt>
                <dd>{t.input.evidence.autoGenerated} - created by the system, for example an assumed close.</dd>
                <dt>No source message</dt>
                <dd>{t.input.evidence.missingSource} - no messageId to link back to.</dd>
              </dl>
            ) : (
              <p>Events could not be read (the key may lack events.read). Evidence is scored at half and nothing is guessed.</p>
            )}
            {d.evidenceDetail.truncated && <p className="small muted">Event pages were capped, so counts cover the most recent events only.</p>}
          </section>

          <section className="panel" aria-labelledby="th-h">
            <h2 id="th-h" style={{ marginTop: 0 }}>
              Theses this trader backs
            </h2>
            {d.theses.length ? (
              <ul>
                {d.theses.map((x) => (
                  <li key={x.id}>
                    <a href={`/theses/${x.id}?window=${window}`}>{x.title}</a> <span className="muted small">{x.asset?.symbol} · {x.status}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small">Not a named backer of any of the {d.thesesChecked} theses checked.</p>
            )}
          </section>
        </div>
      </div>

      <section aria-labelledby="open-h">
        <h2 id="open-h">Open positions</h2>
        <p className="small muted">Current return is mark-to-market from Centaur&apos;s latest stored price (GET /v2/positions/open), not a live quote.</p>
        {d.openPositions.length === 0 ? (
          <Empty message="No open positions returned." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Asset</th>
                  <th scope="col">Direction</th>
                  <th scope="col">Opened</th>
                  <th scope="col" className="num">Open price</th>
                  <th scope="col" className="num">Stored price</th>
                  <th scope="col" className="num">Current return</th>
                </tr>
              </thead>
              <tbody>
                {d.openPositions.map((o) => (
                  <tr key={o.id}>
                    <td>{o.asset?.symbol ?? <Num v={null} />}</td>
                    <td>{o.direction}</td>
                    <td>{fmtDate(o.openAt)}</td>
                    <td className="num">
                      <Num v={o.openPrice} digits={4} />
                    </td>
                    <td className="num">
                      <Num v={o.currentPrice} digits={4} />
                    </td>
                    <td className="num">
                      <Pct v={o.currentReturnPct} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="hist-h">
        <h2 id="hist-h">Position history</h2>
        <p className="small muted">
          {d.positions.length} positions from GET /v2/positions{d.positionsTruncated ? " (first pages only)" : ""}, {linked} linked to their source post. Source
          text is sanitised to plain text on the server. Unscored windows show why.
        </p>
        {d.positions.length === 0 ? (
          <Empty message="No positions returned in the sample window." />
        ) : (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Asset</th>
                    <th scope="col">Dir</th>
                    <th scope="col">Opened</th>
                    <th scope="col" className="num">Open price</th>
                    <th scope="col">Price status</th>
                    <th scope="col" className="num">1D</th>
                    <th scope="col" className="num">7D</th>
                    <th scope="col" className="num">30D</th>
                    <th scope="col" className="num">Current</th>
                    <th scope="col">Event flags</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p) => (
                    <tr key={p.id}>
                      <td>{p.asset?.symbol ?? <Num v={null} />}</td>
                      <td>{p.direction}</td>
                      <td title={fmtTime(p.openAt)}>{fmtDate(p.openAt)}</td>
                      <td className="num">
                        <Num v={p.openPrice} digits={4} />
                      </td>
                      <td>{p.openPriceStatus ?? <Num v={null} />}</td>
                      <td className="num">
                        <WindowReturn r={p.returns["1D"]} />
                      </td>
                      <td className="num">
                        <WindowReturn r={p.returns["7D"]} />
                      </td>
                      <td className="num">
                        <WindowReturn r={p.returns["30D"]} />
                      </td>
                      <td className="num">{p.isOpen ? <Pct v={p.currentReturnPct} /> : <span className="muted small">closed</span>}</td>
                      <td className="small">
                        {p.openEventFlags
                          ? [p.openEventFlags.assumed && "assumed", p.openEventFlags.retrospective && "retrospective", p.openEventFlags.autoGenerated && "auto"].filter(Boolean).join(", ") ||
                            "explicit"
                          : "-"}
                      </td>
                      <td className="wrap">
                        {p.source?.url ? (
                          <a href={p.source.url} target="_blank" rel="noopener noreferrer nofollow">
                            Original post
                          </a>
                        ) : (
                          <span className="muted small">no source link</span>
                        )}
                        {p.source?.text && <div className="source-text">{p.source.text}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {d.positions.length > 40 && (
              <p>
                <button className="btn" type="button" onClick={() => setShowAll((x) => !x)}>
                  {showAll ? "Show fewer" : `Show all ${d.positions.length}`}
                </button>
              </p>
            )}
          </>
        )}
      </section>
    </>
  );
}
