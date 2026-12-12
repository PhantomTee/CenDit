"use client";
import { useState } from "react";
import type { LeaderboardData, ReceiptData } from "@/lib/data/types";
import { WINDOWS } from "@/lib/audit/score";
import { BandBadge, ErrorState, FreshnessLabel, Loading, Num, Pct, Ratio, useApi, WindowToggle } from "./ui";

function Column({ id, window }: { id: string; window: "1D" | "7D" | "30D" }) {
  const r = useApi<ReceiptData>(`/api/traders/${encodeURIComponent(id)}?window=${window}`);
  if (r.state === "loading") return <Loading what="trader" />;
  if (r.state === "error") return <ErrorState message={r.message} code={r.code} />;
  const t = r.data.trader;
  return (
    <section className="panel" aria-label={`Comparison for ${t.identity.name}`}>
      <h2 style={{ marginTop: 0 }}>
        <a href={`/trader/${t.identity.traderId}?window=${window}`}>{t.identity.name}</a>
      </h2>
      <p>
        <span className="score" style={{ fontSize: "1.4rem" }}>
          {t.audit.score.toFixed(1)}
        </span>{" "}
        <BandBadge band={t.audit.band} />
      </p>
      <p className="small">{t.verdict.headline}</p>
      <p className="small">{t.verdict.sentences.join(" ")}</p>
      <h3>Components</h3>
      <dl className="kv">
        {t.audit.components.map((c) => (
          <div key={c.key} style={{ display: "contents" }}>
            <dt>{c.label}</dt>
            <dd className="score">
              {c.earned.toFixed(1)} / {c.possible}
            </dd>
          </div>
        ))}
      </dl>
      <h3>Windows (median, scored, coverage)</h3>
      <dl className="kv">
        {WINDOWS.map((w) => (
          <div key={w} style={{ display: "contents" }}>
            <dt>{w}</dt>
            <dd>
              <Pct v={t.input.windows[w].medianReturnPct} />, <Num v={t.input.windows[w].scored} digits={0} />, <Ratio v={t.input.windows[w].coverageRatio} />
            </dd>
          </div>
        ))}
      </dl>
      <h3>Shape</h3>
      <dl className="kv">
        <dt>Bias</dt>
        <dd>
          {t.directionLabel ?? "-"} (long <Num v={t.input.longSharePct} unit="%" digits={0} />)
        </dd>
        <dt>Top asset</dt>
        <dd>
          {t.topAsset?.symbol ?? "-"} <Num v={t.input.topAssetSharePct} unit="%" digits={0} />
        </dd>
        <dt>Distinct assets</dt>
        <dd>
          <Num v={t.input.distinctAssets} digits={0} />
        </dd>
      </dl>
      <FreshnessLabel f={r.freshness} note="Fixed-window percentage returns." />
    </section>
  );
}

export function CompareView({ initialIds, initialWindow }: { initialIds: string[]; initialWindow: "1D" | "7D" | "30D" }) {
  const [ids, setIds] = useState<string[]>(initialIds);
  const [window, setWindow] = useState(initialWindow);
  const board = useApi<LeaderboardData>(`/api/leaderboard?window=${window}`);
  const options = board.state === "ok" ? [...board.data.rows].sort((a, b) => a.auditedRank - b.auditedRank) : [];

  const setAt = (i: number, v: string) => {
    const next = [...ids];
    next[i] = v;
    setIds(next.filter(Boolean).slice(0, 3));
  };

  return (
    <>
      <h1>Compare up to three traders</h1>
      <div className="filters">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <label htmlFor={`c-${i}`}>Trader {i + 1}</label>
            <select id={`c-${i}`} value={ids[i] ?? ""} onChange={(e) => setAt(i, e.target.value)}>
              <option value="">None</option>
              {options.map((r) => (
                <option key={r.identity.traderId} value={String(r.identity.traderId)}>
                  {r.identity.name} ({r.audit.band})
                </option>
              ))}
            </select>
          </div>
        ))}
        <WindowToggle value={window} onChange={setWindow} />
      </div>
      {ids.length === 0 ? (
        <div className="state">Pick up to three traders to compare their audits side by side.</div>
      ) : (
        <div className="grid grid-3">
          {ids.map((id) => (
            <Column key={`${id}-${window}`} id={id} window={window} />
          ))}
        </div>
      )}
    </>
  );
}
