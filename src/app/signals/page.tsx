"use client";
import { useState } from "react";
import type { ApiResponse, AssetRef, SignalBlock, SignalsData } from "@/lib/data/types";
import { Empty, ErrorState, fmtTime, FreshnessLabel, Loading, Num, Pct, useApi } from "@/components/ui";

function BlockState<T>({ b, name }: { b: SignalBlock<T>; name: string }) {
  if (b.ok) return <p className="small muted">Calculated by Centaur at {fmtTime(b.calculationAt)}. Deterministic at request time, not a backtest.</p>;
  return (
    <div className="state" role="status">
      {name} is unavailable right now: {b.message} <span className="mono small">({b.code})</span>. The rest of this page and the leaderboard still work.
    </div>
  );
}

function Agreement({ v }: { v: boolean | null }) {
  if (v === null) return <span className="muted small">no audited position</span>;
  return v ? <strong className="fired">Disagree</strong> : <span>Agree</span>;
}

function AssetLookup() {
  const [ref, setRef] = useState("");
  const [out, setOut] = useState<string | null>(null);
  const [cands, setCands] = useState<{ id: number; name: string; slug: string | null }[]>([]);
  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setOut("Resolving…");
    setCands([]);
    try {
      const r = await fetch(`/api/assets/resolve?ref=${encodeURIComponent(ref)}`);
      const b = (await r.json()) as ApiResponse<AssetRef[]>;
      if (b.ok) setOut(b.data.length ? `Resolved: ${b.data.map((a) => `${a.symbol} (${a.name}, id ${a.id})`).join(", ")}` : "No asset matches that reference.");
      else {
        setOut(b.error.code === "AMBIGUOUS_IDENTIFIER" ? "That reference matches more than one asset. Pick the one you mean:" : b.error.message);
        setCands(b.error.candidates ?? []);
      }
    } catch {
      setOut("Could not reach the server.");
    }
  };
  return (
    <form onSubmit={go} className="filters" aria-label="Resolve an asset reference">
      <div>
        <label htmlFor="asset-ref">Resolve an asset reference (ticker, slug, alias)</label>
        <input id="asset-ref" type="text" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="BTC" maxLength={64} />
      </div>
      <button className="btn" type="submit" disabled={!ref.trim()}>
        Resolve
      </button>
      {out && (
        <div role="status" className="small" style={{ flexBasis: "100%" }}>
          {out}
          {cands.length > 0 && (
            <ul>
              {cands.map((c) => (
                <li key={c.id}>
                  {c.name} <span className="mono">id {c.id}</span> {c.slug && <span className="muted">slug {c.slug}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}

export default function SignalsPage() {
  const res = useApi<SignalsData>("/api/signals");
  return (
    <>
      <h1>Signal context</h1>
      <p className="muted">
        What the crowd is doing, from Centaur Position Intelligence, next to what audited, passing traders hold now. Prices are Centaur&apos;s latest stored
        prices with their quote time, never fetched fresh on demand. Disagreement is our comparison, not a Centaur signal and not advice.
      </p>
      {res.state === "loading" && <Loading what="Position Intelligence views" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && (
        <>
          <FreshnessLabel f={res.freshness} note="Open returns are from stored prices at the quote time shown, not live quotes." />
          <p className="small">
            Audited passers: {res.data.auditedPassers.ok ? `${res.data.auditedPassers.count} traders pass the ${res.data.auditedPassers.window} audit, ${res.data.auditedPassers.positionsRead} open positions read (GET /v2/positions/open).` : res.data.auditedPassers.message}
          </p>

          <h2>Crowd Fade</h2>
          <BlockState b={res.data.crowdFade} name="Crowd Fade" />
          {res.data.crowdFade.ok &&
            (res.data.crowdFade.rows.length === 0 ? (
              <Empty message="No crowded assets right now." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Asset</th>
                      <th scope="col">Crowd</th>
                      <th scope="col" className="num">Net</th>
                      <th scope="col" className="num">Traders</th>
                      <th scope="col" className="num">Open return</th>
                      <th scope="col">Quote time</th>
                      <th scope="col">Audited passers net</th>
                      <th scope="col">Versus crowd</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.data.crowdFade.rows.map((r) => (
                      <tr key={r.asset?.id}>
                        <td>{r.asset?.symbol}</td>
                        <td>{r.direction}</td>
                        <td className="num">{r.net}</td>
                        <td className="num">{r.traderCount}</td>
                        <td className="num">{r.priceStatus === "available" ? <Pct v={r.openReturnPercent} /> : <span className="dash" title={`Price ${r.priceStatus}`}>price {r.priceStatus}</span>}</td>
                        <td>{fmtTime(r.currentQuoteAt)}</td>
                        <td>{r.audited ? `${r.audited.net > 0 ? "+" : ""}${r.audited.net} (${r.audited.traders} traders)` : "-"}</td>
                        <td>
                          <Agreement v={r.disagree} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          <h2>Smart Money vs Crowd</h2>
          <BlockState b={res.data.smartMoney} name="Smart Money vs Crowd" />
          {res.data.smartMoney.ok &&
            (res.data.smartMoney.rows.length === 0 ? (
              <Empty message="No assets returned." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Asset</th>
                      <th scope="col">Centaur smart money</th>
                      <th scope="col">Crowd</th>
                      <th scope="col" className="num">Gap</th>
                      <th scope="col">Quote time</th>
                      <th scope="col">Audited passers net</th>
                      <th scope="col">Passers versus crowd</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.data.smartMoney.rows.map((r) => (
                      <tr key={r.asset?.id}>
                        <td>{r.asset?.symbol}</td>
                        <td>
                          {r.smartDirection} <Num v={r.smartNetPercent} unit="%" digits={0} />
                        </td>
                        <td>
                          {r.crowdDirection} <Num v={r.crowdNetPercent} unit="%" digits={0} />
                        </td>
                        <td className="num">
                          <Num v={r.gap} digits={1} />
                        </td>
                        <td>{fmtTime(r.currentQuoteAt)}</td>
                        <td>{r.audited ? `${r.audited.net > 0 ? "+" : ""}${r.audited.net} (${r.audited.traders} traders)` : "-"}</td>
                        <td>
                          <Agreement v={r.disagree} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          <h2>Trending</h2>
          <BlockState b={res.data.trending} name="Trending" />
          {res.data.trending.ok &&
            (res.data.trending.rows.length === 0 ? (
              <Empty message="Nothing trending." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Asset</th>
                      <th scope="col">Direction</th>
                      <th scope="col" className="num">Traders</th>
                      <th scope="col" className="num">Net change</th>
                      <th scope="col" className="num">Open return</th>
                      <th scope="col">Quote time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {res.data.trending.rows.map((r) => (
                      <tr key={r.asset?.id}>
                        <td>{r.asset?.symbol}</td>
                        <td>{r.direction}</td>
                        <td className="num">{r.traderCount}</td>
                        <td className="num">{r.delta > 0 ? `+${r.delta}` : r.delta}</td>
                        <td className="num">{r.priceStatus === "available" ? <Pct v={r.openReturnPercent} /> : <span className="dash" title={`Price ${r.priceStatus}`}>price {r.priceStatus}</span>}</td>
                        <td>{fmtTime(r.currentQuoteAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          <h2>Asset lookup</h2>
          <AssetLookup />
        </>
      )}
    </>
  );
}
