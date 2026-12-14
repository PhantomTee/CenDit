"use client";
import { useEffect, useState } from "react";
import { ErrorState, FreshnessLabel, Loading, fmtTime, useApi } from "@/components/ui";
import { PageHead, Side, Signed, TraderChip, type TraderLite } from "@/components/pegasus";

interface Data {
  url: string;
  platform: "X" | "TELEGRAM";
  handle: string;
  trader: TraderLite | null;
  status: "not_tracked" | "not_read" | "no_trade" | "trade";
  message: { text: string | null; writtenAt: string; url: string | null } | null;
  trades: {
    type: string;
    direction: "long" | "short";
    asset: { id: number; symbol: string; name: string };
    price: number | null;
    at: string;
    returns: Record<"1D" | "7D" | "30D", number | null>;
    open: boolean;
  }[];
  record: { assetSymbol: string; calls: number; winRatePct: number | null; medianPct: number | null; overallCalls: number; overallWinRatePct: number | null; overallMedianPct: number | null }[];
}

const HEAD: Record<Data["status"], string> = {
  trade: "Centaur read a trade in this post.",
  no_trade: "Centaur read this post but found no trade in it.",
  not_read: "This trader is tracked, but Centaur has not read this post.",
  not_tracked: "Centaur does not track this account.",
};

export default function CheckPage() {
  const [text, setText] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("url");
    if (u) {
      setText(u);
      setUrl(u);
    }
  }, []);
  const r = useApi<Data>(url ? `/api/check?url=${encodeURIComponent(url)}` : null);
  const go = (v: string) => {
    if (!v.trim()) return;
    setUrl(v.trim());
    window.history.replaceState(null, "", `/check?url=${encodeURIComponent(v.trim())}`);
  };
  return (
    <>
      <PageHead
        title="Check a Post"
        lede="Saw a call on X or Telegram? Paste the link. Pegasus finds the trade Centaur read from it, shows how it has done since, and what this trader's record on that asset looks like."
      />
      <form
        className="p-input"
        onSubmit={(e) => {
          e.preventDefault();
          go(text);
        }}
      >
        <label htmlFor="post" className="sr-only">
          Post link
        </label>
        <input id="post" type="url" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://x.com/name/status/... or https://t.me/channel/123" autoComplete="off" maxLength={300} />
        <button className="btn primary" type="submit">
          Check this post
        </button>
      </form>

      {!url && <div className="state">Works with links to single posts on x.com, twitter.com and public t.me channels.</div>}
      {url && r.state === "loading" && <Loading what="the post and its trade" />}
      {url && r.state === "error" && <ErrorState message={r.message} code={r.code === "BAD_INPUT" ? undefined : r.code} />}
      {url && r.state === "ok" && (
        <>
          <div className="verdict" style={{ borderLeftColor: r.data.status === "trade" ? "var(--signal)" : "var(--rule-strong)", marginBottom: ".9rem" }}>
            <div className="head">{HEAD[r.data.status]}</div>
            <div className="small muted" style={{ marginTop: ".3rem" }}>
              {r.data.status === "not_tracked" && `No tracked trader matches @${r.data.handle}. Centaur covers a curated set of public traders.`}
              {r.data.status === "not_read" && "It may be older than the window Pegasus searches, or it may not be in Centaur's record yet."}
              {r.data.status === "no_trade" && "The post is commentary, or a view without a position. Centaur records it but opens no trade."}
              {r.data.status === "trade" && "Returns are Centaur's fixed snapshots after the trade opened. A snapshot is n/a until enough time has passed."}
            </div>
          </div>

          <div className="bento">
            <section className="card">
              {r.data.trader && (
                <div style={{ marginBottom: ".6rem" }}>
                  <TraderChip t={r.data.trader} />
                </div>
              )}
              {r.data.message && (
                <>
                  <blockquote className="post-quote">{r.data.message.text ?? "(no text)"}</blockquote>
                  <div className="small muted">
                    Posted {fmtTime(r.data.message.writtenAt)}.{" "}
                    {r.data.message.url && (
                      <a href={r.data.message.url} target="_blank" rel="noopener noreferrer">
                        Open the post
                      </a>
                    )}
                  </div>
                </>
              )}
              {r.data.trades.length > 0 && (
                <div className="table-wrap" style={{ marginTop: ".8rem" }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Trade</th>
                        <th className="num">Price</th>
                        <th className="num">1D</th>
                        <th className="num">7D</th>
                        <th className="num">30D</th>
                        <th>Now</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.data.trades.map((t, i) => (
                        <tr key={i}>
                          <td>
                            <Side d={t.direction} /> <b className="mono">{t.asset.symbol}</b> <span className="muted small">{t.type}</span>
                          </td>
                          <td className="num">{t.price ?? "n/a"}</td>
                          <td className="num">
                            <Signed v={t.returns["1D"]} />
                          </td>
                          <td className="num">
                            <Signed v={t.returns["7D"]} />
                          </td>
                          <td className="num">
                            <Signed v={t.returns["30D"]} />
                          </td>
                          <td>{t.open ? "Still open" : "Closed"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
            {r.data.record.length > 0 && (
              <section className="card">
                <div className="card-head">
                  <h2>Their record, last 12 months</h2>
                </div>
                {r.data.record.map((x) => (
                  <dl key={x.assetSymbol} className="kv" style={{ marginBottom: ".8rem" }}>
                    <dt>Calls on {x.assetSymbol}</dt>
                    <dd className="mono">{x.calls}</dd>
                    <dt>Won at 30D</dt>
                    <dd className="mono">{x.winRatePct === null ? "n/a" : `${x.winRatePct.toFixed(0)}%`}</dd>
                    <dt>Median at 30D</dt>
                    <dd>
                      <Signed v={x.medianPct} />
                    </dd>
                    <dt>All calls</dt>
                    <dd className="mono">
                      {x.overallCalls}, {x.overallWinRatePct === null ? "n/a" : `${x.overallWinRatePct.toFixed(0)}%`} won
                    </dd>
                  </dl>
                ))}
                <p className="p-note">Scored calls only. A call is scored once its 30D snapshot is ready.</p>
              </section>
            )}
          </div>
          <div style={{ marginTop: "1rem" }}>
            <FreshnessLabel f={r.freshness} note="The post, trade and returns are Centaur data. Pegasus only matches the link to them." />
          </div>
        </>
      )}
    </>
  );
}
