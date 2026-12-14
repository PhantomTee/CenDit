"use client";
import { ErrorState, FreshnessLabel, Loading, fmtTime, useApi } from "@/components/ui";
import { PageHead, ShareRow, Side, SplitBar } from "@/components/pegasus";
import type { RecapData } from "@/lib/pegasus/service";


export default function RecapPage() {
  const r = useApi<RecapData>("/api/recap");
  return (
    <>
      <PageHead title="Daily Recap" lede="The last 24 hours of tracked trades, in one screen. What traders piled into, what they got out of, and the latest calls as they came in." />
      {r.state === "loading" && <Loading what="the last 24 hours of trades" />}
      {r.state === "error" && <ErrorState message={r.message} code={r.code} />}
      {r.state === "ok" && <Recap d={r.data} f={r.freshness} />}
    </>
  );
}

function Recap({ d, f }: { d: RecapData; f: Parameters<typeof FreshnessLabel>[0]["f"] }) {
  const top = d.piledInto[0];
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <>
      <div className="tiles" style={{ marginBottom: ".8rem" }}>
        <div className="tile">
          <div className="k">Trades read</div>
          <div className="v">{d.events}</div>
          <div className="d">from {d.messages} posts</div>
        </div>
        <div className="tile">
          <div className="k">Traders active</div>
          <div className="v">{d.traders}</div>
        </div>
        <div className="tile">
          <div className="k">Opened or added</div>
          <div className="v pos">{d.opens}</div>
        </div>
        <div className="tile">
          <div className="k">Closed or cut</div>
          <div className="v neg">{d.closes}</div>
        </div>
        <div className="tile">
          <div className="k">New positions long</div>
          <div className="v">{d.longShare === null ? "n/a" : `${d.longShare.toFixed(0)}%`}</div>
        </div>
      </div>
      {d.events === 0 ? (
        <div className="state">Centaur read no trades in the last 24 hours.</div>
      ) : (
        <div className="bento">
          <section className="card">
            <div className="card-head">
              <h2>Where the action was</h2>
              <span className="meta">Distinct traders per asset, {fmtTime(d.from)} to {fmtTime(d.to)}</span>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Asset</th>
                    <th className="num">Traders</th>
                    <th style={{ width: "40%" }}>Opened long vs short</th>
                    <th className="num">Closed</th>
                  </tr>
                </thead>
                <tbody>
                  {d.assets.map((a) => (
                    <tr key={a.assetId}>
                      <td>
                        <b className="mono">{a.symbol}</b> <span className="muted small">{a.name}</span>
                      </td>
                      <td className="num">{a.traders}</td>
                      <td>
                        <SplitBar long={a.openLong} short={a.openShort} />
                      </td>
                      <td className="num">{a.closes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="card">
            <div className="card-head">
              <h2>Latest calls</h2>
            </div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: ".55rem" }}>
              {d.latest.map((e, i) => (
                <li key={i} className="small">
                  <Side d={e.direction} /> <b className="mono">{e.symbol}</b> {e.type} by <a href={`/wrapped/${e.traderId}`}>{e.trader}</a>
                  <div className="muted">
                    {fmtTime(e.at)}{" "}
                    {e.url && (
                      <a href={e.url} target="_blank" rel="noopener noreferrer">
                        post
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {top && (
              <ShareRow
                text={`Pegasus Daily Recap: ${d.events} tracked trades in 24h. Most opened: ${top.symbol} (${top.openLong} long, ${top.openShort} short).`}
                url={`${origin}/recap`}
                image="/api/card/recap"
                file="pegasus-recap.png"
              />
            )}
          </section>
        </div>
      )}
      {d.truncated && <p className="p-note">Busy day: Centaur had more posts than Pegasus reads at once. Counts cover the latest 1,000.</p>}
      <div style={{ marginTop: ".8rem" }}>
        <FreshnessLabel f={f} note="Trades come from the Centaur feed for the last 24 hours. Counts per asset are Pegasus tallies of distinct traders." />
      </div>
    </>
  );
}
