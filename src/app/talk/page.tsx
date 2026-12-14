"use client";
import { ErrorState, FreshnessLabel, Loading, useApi } from "@/components/ui";
import { PageHead, TraderChip, type TraderLite } from "@/components/pegasus";

interface Row {
  key: number;
  views: number;
  followed: number;
  trades: number;
  followPct: number | null;
}
interface Data {
  available: boolean;
  reason: string | null;
  days: number;
  views: number;
  followed: number;
  followPct: number | null;
  traders: (Row & { trader: TraderLite })[];
  assets: (Row & { asset: { id: number; symbol: string; name: string } })[];
  truncated: boolean;
}

function Bar({ pct }: { pct: number | null }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: ".5rem" }}>
      <div style={{ flex: 1, height: 6, background: "var(--well)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${pct ?? 0}%`, height: "100%", background: "var(--signal)" }} />
      </div>
      <span className="mono small" style={{ width: "3.2rem", textAlign: "right" }}>
        {pct === null ? "n/a" : `${pct.toFixed(0)}%`}
      </span>
    </div>
  );
}

export default function TalkPage() {
  const r = useApi<Data>("/api/talk");
  return (
    <>
      <PageHead
        title="Talk vs Trade"
        lede="Traders post opinions without opening a position. Centaur records those as trade views. This screen checks how often a view turned into a real trade on the same asset and side within 7 days."
      />
      {r.state === "loading" && <Loading what="trade views and positions" />}
      {r.state === "error" && <ErrorState message={r.message} code={r.code} />}
      {r.state === "ok" &&
        (!r.data.available || r.data.views === 0 ? (
          <div className="state">{r.data.reason ?? "No trade views to compare."}</div>
        ) : (
          <>
            <div className="verdict" style={{ borderLeftColor: "var(--signal)", marginBottom: ".9rem" }}>
              <div className="head">
                {r.data.followed} of {r.data.views} views became a trade within a week ({r.data.followPct?.toFixed(0)}%).
              </div>
              <div className="small muted" style={{ marginTop: ".3rem" }}>
                Views posted in the last {r.data.days} days. A view counts as followed through when the same trader opened the same side on the same asset within 7 days.
              </div>
            </div>
            <div className="grid grid-2">
              <section className="card">
                <div className="card-head">
                  <h2>By trader</h2>
                  <span className="meta">Most views first</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Trader</th>
                        <th className="num">Views</th>
                        <th className="num">Trades</th>
                        <th style={{ width: "34%" }}>Followed through</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.data.traders.map((t) => (
                        <tr key={t.key}>
                          <td>
                            <TraderChip t={t.trader} />
                          </td>
                          <td className="num">{t.views}</td>
                          <td className="num">{t.trades}</td>
                          <td>
                            <Bar pct={t.followPct} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <section className="card">
                <div className="card-head">
                  <h2>By asset</h2>
                  <span className="meta">Most talked about first</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Asset</th>
                        <th className="num">Views</th>
                        <th className="num">Trades</th>
                        <th style={{ width: "34%" }}>Followed through</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.data.assets.map((a) => (
                        <tr key={a.key}>
                          <td>
                            <b className="mono">{a.asset.symbol}</b> <span className="muted small">{a.asset.name}</span>
                          </td>
                          <td className="num">{a.views}</td>
                          <td className="num">{a.trades}</td>
                          <td>
                            <Bar pct={a.followPct} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
            <p className="p-note">
              Trades counts every position the trader opened on that asset in the window, whether or not it followed a view. A low rate is not a bad sign by itself: some traders share ideas they never meant to trade.
            </p>
            {r.data.truncated && <p className="p-note">Centaur had more views than Pegasus reads at once. Figures cover the latest 1,000.</p>}
          </>
        ))}
      {r.state === "ok" && (
        <div style={{ marginTop: ".8rem" }}>
          <FreshnessLabel f={r.freshness} note="Views and positions are Centaur data. Trade views are a Centaur beta. The follow-through rate is a Pegasus computation." />
        </div>
      )}
    </>
  );
}
