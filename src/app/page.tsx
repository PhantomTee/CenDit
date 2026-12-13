"use client";
import { useMemo, useState } from "react";
import type { LeaderboardData, LeaderboardRow } from "@/lib/data/types";
import { Avatar, BandBadge, Empty, ErrorState, FreshnessLabel, Loading, Num, Pct, Ratio, useApi, WindowToggle } from "@/components/ui";
import { TraderSearch } from "@/components/TraderSearch";

type Mode = "headline" | "audited";

export default function LeaderboardPage() {
  const [window, setWindow] = useState<"1D" | "7D" | "30D">("30D");
  const [platform, setPlatform] = useState<"" | "X" | "TELEGRAM">("");
  const [mode, setMode] = useState<Mode>("audited");
  const [bias, setBias] = useState("");
  const [asset, setAsset] = useState("");
  const [minScored, setMinScored] = useState(3);
  const [passOnly, setPassOnly] = useState(false);
  const [flip, setFlip] = useState(0);

  const res = useApi<LeaderboardData>(`/api/leaderboard?window=${window}${platform ? `&platform=${platform}` : ""}`);

  const rows = useMemo(() => {
    if (res.state !== "ok") return [];
    const scored = (r: LeaderboardRow) => r.input.windows[window].scored ?? r.rankingScored ?? 0;
    return res.data.rows
      .filter((r) => (!bias || r.directionLabel === bias) && (!asset || String(r.topAsset?.id) === asset) && scored(r) >= minScored && (!passOnly || r.audit.band === "Pass"))
      .sort((a, b) => (mode === "headline" ? a.headlineRank - b.headlineRank : a.auditedRank - b.auditedRank));
  }, [res, bias, asset, minScored, passOnly, mode, window]);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setFlip((x) => x + 1);
  };

  const biggestFall = useMemo(() => {
    if (res.state !== "ok") return null;
    return [...res.data.rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0] ?? null;
  }, [res]);

  return (
    <>
      <h1>Audited leaderboard</h1>
      <p className="muted">
        Headline rank orders traders by Centaur mean return. Audited rank orders the same traders by Audit Score, which penalises small samples, low
        coverage, outlier dependence, one-asset and one-direction records and weak evidence. <a href="/methodology">How the score works</a>.
      </p>

      <TraderSearch />

      <div className="filters">
        <WindowToggle value={window} onChange={setWindow} />
        <div>
          <span id="mode-label" style={{ display: "block", fontSize: ".78rem", marginBottom: ".2rem" }} className="muted">
            Rank by
          </span>
          <div className="seg" role="group" aria-labelledby="mode-label">
            <button type="button" aria-pressed={mode === "headline"} onClick={() => switchMode("headline")}>
              Headline rank
            </button>
            <button type="button" aria-pressed={mode === "audited"} onClick={() => switchMode("audited")}>
              Audited rank
            </button>
          </div>
        </div>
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
            {res.state === "ok" &&
              res.data.assets.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.symbol}
                </option>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="f-min">Min scored positions</label>
          <input id="f-min" type="number" min={0} max={500} value={minScored} onChange={(e) => setMinScored(Math.max(0, Number(e.target.value) || 0))} />
        </div>
        <label className="check" htmlFor="f-pass">
          <input id="f-pass" type="checkbox" checked={passOnly} onChange={(e) => setPassOnly(e.target.checked)} />
          Pass only
        </label>
      </div>

      {res.state === "loading" && <Loading what="rankings and trader stats" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && (
        <>
          <FreshnessLabel f={res.freshness} />
          {res.data.completeness && (
            <p className="small muted">
              Population: {res.data.completeness.matchedTraders} traders matched, {res.data.completeness.qualifiedTraders} qualified with at least 3 scored
              positions, top {res.data.completeness.returned} by mean {window} return returned (POST /v2/traders/rankings/query, maximum 50). Showing {rows.length}{" "}
              after filters.
            </p>
          )}
          {biggestFall && biggestFall.auditedRank > biggestFall.headlineRank && (
            <p className="small">
              Biggest fall: <a href={`/trader/${biggestFall.identity.traderId}?window=${window}`}>{biggestFall.identity.name}</a>, headline #
              {biggestFall.headlineRank}, audited #{biggestFall.auditedRank}, down {biggestFall.auditedRank - biggestFall.headlineRank}.
            </p>
          )}
          {rows.length === 0 ? (
            <Empty message="No traders match these filters. Lower the minimum scored positions or clear filters." />
          ) : (
            <div className="table-wrap">
              <table>
                <caption className="muted small" style={{ textAlign: "left", padding: ".5rem .6rem" }}>
                  Sorted by {mode === "headline" ? "headline rank (Centaur mean return)" : "audited rank (Audit Score)"}, {window} window
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="num">{mode === "headline" ? "Headline" : "Audited"}</th>
                    <th scope="col">Trader</th>
                    <th scope="col" className="num">Audit Score</th>
                    <th scope="col">Band</th>
                    <th scope="col">Rank change</th>
                    <th scope="col" className="hide-sm">Platform</th>
                    <th scope="col" className="num">Mean {window}</th>
                    <th scope="col" className="num">Median {window}</th>
                    <th scope="col" className="num">Win rate</th>
                    <th scope="col" className="num">Scored</th>
                    <th scope="col" className="num">Coverage</th>
                    <th scope="col" className="hide-sm">Bias</th>
                    <th scope="col" className="hide-sm">Asset focus</th>
                    <th scope="col">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const w = r.input.windows[window];
                    const delta = r.headlineRank - r.auditedRank;
                    const moved = flip > 0 && delta !== 0;
                    return (
                      <tr key={`${r.identity.traderId}-${flip}`} className={moved ? "moved" : undefined}>
                        <td className="num score">{mode === "headline" ? r.headlineRank : r.auditedRank}</td>
                        <td>
                          <span className="who">
                            <Avatar name={r.identity.name} url={r.identity.avatarUrl} />
                            <span>
                              <a href={`/trader/${r.identity.traderId}?window=${window}`}>{r.identity.name}</a>
                              {r.identity.handle && <span className="muted small hide-sm"> @{r.identity.handle}</span>}
                            </span>
                          </span>
                        </td>
                        <td className="num score">{r.audit.score.toFixed(1)}</td>
                        <td>
                          <BandBadge band={r.audit.band} />
                        </td>
                        <td>
                          <span className="small">
                            H#{r.headlineRank} A#{r.auditedRank}{" "}
                            {delta === 0 ? (
                              <span className="muted">no change</span>
                            ) : delta > 0 ? (
                              <span className="rank-up">up {delta}</span>
                            ) : (
                              <span className="rank-down">down {-delta}</span>
                            )}
                          </span>
                        </td>
                        <td className="hide-sm">{r.identity.platform === "TELEGRAM" ? "Telegram" : r.identity.platform ?? <Num v={null} />}</td>
                        <td className="num">
                          <Pct v={r.headlineValue} />
                        </td>
                        <td className="num">
                          <Pct v={w.medianReturnPct} />
                        </td>
                        <td className="num">
                          <Num v={w.winRatePct} unit="%" digits={1} />
                        </td>
                        <td className="num">
                          <Num v={w.scored} digits={0} />
                        </td>
                        <td className="num">
                          <Ratio v={w.coverageRatio} />
                        </td>
                        <td className="hide-sm">{r.directionLabel ?? <Num v={null} />}</td>
                        <td className="hide-sm">
                          {r.topAsset ? (
                            <>
                              {r.topAsset.symbol} <span className="muted small">{r.input.topAssetSharePct?.toFixed(0)}%</span>
                            </>
                          ) : (
                            <Num v={null} />
                          )}
                        </td>
                        <td>
                          <a className="btn" href={`/trader/${r.identity.traderId}?window=${window}`} aria-label={`Open receipt for ${r.identity.name}`}>
                            Receipt
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {res.data.missingTraderIds.length > 0 && (
            <p className="small muted">{res.data.missingTraderIds.length} ranked traders were unavailable from GET /v2/traders/stats and are not shown.</p>
          )}
        </>
      )}
    </>
  );
}
