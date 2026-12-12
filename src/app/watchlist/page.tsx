"use client";
import { useEffect, useState } from "react";
import { readWatchlist, writeWatchlist, type WatchItem } from "@/lib/watchlist";
import type { ApiResponse, ReceiptData } from "@/lib/data/types";
import { BandBadge, Empty, fmtTime } from "@/components/ui";
import type { Band } from "@/lib/audit/score";

interface Current {
  score: number | null;
  band: Band | null;
  error: string | null;
  source: "live" | "sample" | null;
}

export default function WatchlistPage() {
  const [items, setItems] = useState<WatchItem[] | null>(null);
  const [current, setCurrent] = useState<Record<number, Current>>({});

  useEffect(() => {
    const list = readWatchlist();
    setItems(list);
    list.forEach((it) => {
      fetch(`/api/traders/${it.traderId}?window=${it.window}`)
        .then((r) => r.json() as Promise<ApiResponse<ReceiptData>>)
        .then((b) =>
          setCurrent((c) => ({
            ...c,
            [it.traderId]: b.ok
              ? { score: b.data.trader.audit.score, band: b.data.trader.audit.band, error: null, source: b.freshness.source }
              : { score: null, band: null, error: b.error.message, source: b.freshness.source },
          })),
        )
        .catch(() => setCurrent((c) => ({ ...c, [it.traderId]: { score: null, band: null, error: "Network error", source: null } })));
    });
  }, []);

  const remove = (id: number) => {
    const next = (items ?? []).filter((x) => x.traderId !== id);
    writeWatchlist(next);
    setItems(next);
  };

  return (
    <>
      <h1>Watchlist</h1>
      <p className="muted">Stored only in this browser. No account. Shows the Audit Score when you added the trader and the score now, so change is visible.</p>
      {items === null ? null : items.length === 0 ? (
        <Empty message="Your watchlist is empty. Open a trader receipt and choose Add to watchlist." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Trader</th>
                <th scope="col">Window</th>
                <th scope="col">Added</th>
                <th scope="col" className="num">Score at add</th>
                <th scope="col" className="num">Score now</th>
                <th scope="col" className="num">Change</th>
                <th scope="col">Band now</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const c = current[it.traderId];
                const mismatch = c?.source && c.source !== it.source;
                const change = c?.score !== null && c?.score !== undefined ? c.score - it.scoreAtAdd : null;
                return (
                  <tr key={`${it.traderId}-${it.source}`}>
                    <td>
                      <a href={`/trader/${it.traderId}?window=${it.window}`}>{it.name}</a>
                      {it.source === "sample" && <span className="tag">sample</span>}
                    </td>
                    <td>{it.window}</td>
                    <td>{fmtTime(it.addedAt)}</td>
                    <td className="num score">{it.scoreAtAdd.toFixed(1)}</td>
                    <td className="num score">{c ? (c.score !== null ? c.score.toFixed(1) : <span title={c.error ?? ""}>-</span>) : "…"}</td>
                    <td className="num">
                      {mismatch ? (
                        <span className="small muted">different data source</span>
                      ) : change === null ? (
                        "-"
                      ) : (
                        <span className={change > 0 ? "pos" : change < 0 ? "neg" : ""}>
                          {change > 0 ? "+" : ""}
                          {change.toFixed(1)}
                        </span>
                      )}
                    </td>
                    <td>{c?.band ? <BandBadge band={c.band} /> : "-"}</td>
                    <td>
                      <button className="btn" type="button" onClick={() => remove(it.traderId)} aria-label={`Remove ${it.name} from watchlist`}>
                        Remove
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
