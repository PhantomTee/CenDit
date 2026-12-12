"use client";
import { useMemo, useState } from "react";
import type { ThesisSummary } from "@/lib/data/types";
import { Empty, ErrorState, fmtDate, FreshnessLabel, Loading, useApi, WindowToggle } from "@/components/ui";

const STATUSES = ["active", "emerging", "stale", "invalidated", "target_hit", "expired", "played_out"];

export default function ThesesPage() {
  const [window, setWindow] = useState<"1D" | "7D" | "30D">("30D");
  const [status, setStatus] = useState("");
  const res = useApi<ThesisSummary[]>(`/api/theses?window=${window}`);
  const rows = useMemo(() => (res.state === "ok" ? res.data.filter((t) => !status || t.status === status) : []), [res, status]);

  return (
    <>
      <h1>Thesis audit</h1>
      <p className="muted">
        Centaur theses are falsifiable arguments traders give for their trades: what must be true, and what would prove them wrong. Centaur updates theses once
        a day. Centaur Audit adds a <strong>Thesis Strength</strong> reading from the Audit Scores of the named backers. Thesis Strength is our computation,
        not a Centaur field. <a href="/methodology#thesis">See the rule</a>.
      </p>
      <div className="filters">
        <WindowToggle value={window} onChange={setWindow} label="Backer audit window" />
        <div>
          <label htmlFor="t-status">Status</label>
          <select id="t-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
      {res.state === "loading" && <Loading what="theses and backer audits" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && (
        <>
          <FreshnessLabel f={res.freshness} note="Theses update once a day. Backer Audit Scores use fixed-window percentage returns, not realised profit." />
          {rows.length === 0 ? (
            <Empty message="No theses match this status." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Thesis</th>
                    <th scope="col">Asset</th>
                    <th scope="col">Side</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="num">Importance</th>
                    <th scope="col" className="num">Backers</th>
                    <th scope="col" className="num">Thesis Strength</th>
                    <th scope="col">Must be true</th>
                    <th scope="col">Wrong if</th>
                    <th scope="col">Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.id}>
                      <td className="wrap">
                        <a href={`/theses/${t.id}?window=${window}`}>{t.title}</a>
                        <div className="small muted">{t.category}</div>
                      </td>
                      <td>{t.asset?.symbol ?? "-"}</td>
                      <td>{t.side}</td>
                      <td>{t.status}</td>
                      <td className="num">{t.importance.toFixed(1)}</td>
                      <td className="num">{t.backerCount}</td>
                      <td className="num">
                        {t.strength ? (
                          <>
                            <span className="score">{t.strength.value.toFixed(1)}</span> <span className="small muted">{t.strength.label}</span>
                            <div className="small muted">{t.strength.passingBackers} passing backers</div>
                          </>
                        ) : (
                          <span className="dash" title="Thesis detail unavailable, strength not computed">
                            -
                          </span>
                        )}
                      </td>
                      <td className="wrap small">{t.mustBeTrue ?? "-"}</td>
                      <td className="wrap small">{t.wrongIf ?? "-"}</td>
                      <td>{fmtDate(t.lastSupportAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
