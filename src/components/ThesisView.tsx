"use client";
import { useEffect, useState } from "react";
import type { ThesisDetail } from "@/lib/data/types";
import { BandBadge, Empty, ErrorState, fmtDate, FreshnessLabel, Loading, Num, useApi, WindowToggle } from "./ui";

function Feedback({ thesisId }: { thesisId: number }) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/thesis-feedback")
      .then((r) => r.json() as Promise<{ enabled: boolean }>)
      .then((b) => setEnabled(b.enabled))
      .catch(() => setEnabled(false));
  }, []);
  if (enabled === null) return null;
  if (!enabled)
    return <p className="small muted">Agree or disagree feedback (POST /v2/thesis-feedback) is available only with a live Centaur key, so it is hidden here.</p>;
  const send = async (rating: "up" | "down") => {
    setMsg("Sending…");
    try {
      const r = await fetch("/api/thesis-feedback", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ thesisId, rating }) });
      const b = (await r.json()) as { ok: boolean; error?: { message: string } };
      setMsg(b.ok ? "Feedback recorded by Centaur." : `Not recorded: ${b.error?.message ?? "error"}`);
    } catch {
      setMsg("Not recorded: network error.");
    }
  };
  return (
    <div>
      <p className="small">Send feedback to Centaur on this thesis (POST /v2/thesis-feedback). This rates the thesis extraction, it is not a trade signal.</p>
      <div style={{ display: "flex", gap: ".5rem" }}>
        <button className="btn" type="button" onClick={() => send("up")}>
          Agree
        </button>
        <button className="btn" type="button" onClick={() => send("down")}>
          Disagree
        </button>
      </div>
      {msg && (
        <p className="small" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

export function ThesisView({ id, initialWindow }: { id: string; initialWindow: "1D" | "7D" | "30D" }) {
  const [window, setWindow] = useState(initialWindow);
  const res = useApi<ThesisDetail>(`/api/theses/${encodeURIComponent(id)}?window=${window}`);
  if (res.state === "loading") return <Loading what="the thesis and its backers" />;
  if (res.state === "error") return <ErrorState message={res.message} code={res.code} />;
  const t = res.data;
  const s = t.strength;
  return (
    <>
      <p className="small">
        <a href="/theses">Theses</a> / Thesis
      </p>
      <h1>{t.title}</h1>
      <p className="muted">
        {t.asset ? `${t.asset.symbol} (${t.asset.name})` : "Asset unavailable"} · side {t.side} · status <strong>{t.status}</strong> · importance{" "}
        {t.importance.toFixed(2)} · {t.category} · last support {fmtDate(t.lastSupportAt)}
      </p>
      <div className="filters">
        <WindowToggle value={window} onChange={setWindow} label="Backer audit window" />
      </div>
      <FreshnessLabel f={res.freshness} note="Theses update once a day. Backer scores use fixed-window percentage returns, not realised profit." />

      <div className="grid grid-2">
        <section className="panel" aria-labelledby="claim-h">
          <h2 id="claim-h" style={{ marginTop: 0 }}>
            The claim
          </h2>
          <p>{t.statement}</p>
          <h3>What must be true</h3>
          <p>{t.mustBeTrue ?? "Not stated by Centaur for this thesis."}</p>
          <h3>What would prove it wrong</h3>
          <p>{t.wrongIf ?? "Not stated by Centaur for this thesis."}</p>
          <Feedback thesisId={t.id} />
        </section>
        <section className="panel" aria-labelledby="str-h">
          <h2 id="str-h" style={{ marginTop: 0 }}>
            Thesis Strength <span className="score">{s.value.toFixed(1)}</span> <span className="muted small">{s.label}, Centaur Audit computation</span>
          </h2>
          <p className="small">Strength = 50% backer quality + 20% backer breadth + 15% status + 15% importance. Not a Centaur field.</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Part</th>
                  <th scope="col" className="num">Factor</th>
                  <th scope="col" className="num">Weight</th>
                  <th scope="col" className="num">Points</th>
                  <th scope="col">How</th>
                </tr>
              </thead>
              <tbody>
                {s.parts.map((p) => (
                  <tr key={p.label}>
                    <td>{p.label}</td>
                    <td className="num">{p.factor.toFixed(2)}</td>
                    <td className="num">{Math.round(p.weight * 100)}%</td>
                    <td className="num">{p.points.toFixed(1)}</td>
                    <td className="wrap small">{p.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">
            {s.passingBackers} of {s.scoredBackers} scored backers pass the audit. Strong at 65 or more, Moderate at 40 or more, otherwise Weak.
          </p>
        </section>
      </div>

      <section aria-labelledby="back-h">
        <h2 id="back-h">Backers and their audits</h2>
        <p className="small muted">
          {t.backersTotal} backers named by Centaur{t.backers.length < t.backersTotal ? `, first ${t.backers.length} shown` : ""}. Each Audit Score is computed
          for the {window} window. Open a receipt to see why.
        </p>
        {t.backers.length === 0 ? (
          <Empty message="Centaur returned no backers for this thesis." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Backer</th>
                  <th scope="col" className="num">Centaur weight</th>
                  <th scope="col" className="num">Audit Score</th>
                  <th scope="col">Band</th>
                  <th scope="col">Last support</th>
                  <th scope="col">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {t.backers.map((b) => (
                  <tr key={b.traderId}>
                    <td>{b.name}</td>
                    <td className="num">
                      <Num v={b.weight} />
                    </td>
                    <td className="num score">
                      <Num v={b.score} digits={1} />
                    </td>
                    <td>
                      <BandBadge band={b.band} />
                    </td>
                    <td>{fmtDate(b.lastSupportAt)}</td>
                    <td>
                      <a className="btn" href={`/trader/${b.traderId}?window=${window}`} aria-label={`Open receipt for ${b.name}`}>
                        Receipt
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
