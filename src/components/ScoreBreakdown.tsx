"use client";
import type { AuditResult } from "@/lib/audit/score";

function rawText(v: number | string | null): string {
  if (v === null) return "unavailable";
  if (typeof v === "number") return String(Math.round(v * 100) / 100);
  return v;
}

export function ScoreBreakdown({ audit }: { audit: AuditResult }) {
  return (
    <div className="panel">
      <h2 style={{ marginTop: 0 }}>
        Score breakdown <span className="score">{audit.score.toFixed(1)}</span> <span className="muted small">of 100, {audit.window} window</span>
      </h2>
      {audit.components.map((c) => (
        <div className="comp" key={c.key}>
          <div className="comp-head">
            <span>{c.label}</span>
            <span className="score">
              {c.earned.toFixed(1)} / {c.possible}
            </span>
          </div>
          <div className="bar" aria-hidden="true">
            <span style={{ width: `${Math.max(0, Math.min(100, (c.earned / c.possible) * 100))}%` }} />
          </div>
          {c.parts.map((p) => (
            <div className="part" key={p.label}>
              <div>
                <strong>{p.label}</strong>{" "}
                <span className="score small">
                  {p.possible === 0 ? (p.earned < 0 ? `${p.earned}` : "0") : `${p.earned.toFixed(1)} of ${p.possible}`}
                </span>{" "}
                {p.estimated && <span className="est">estimated, value unavailable</span>}
              </div>
              <div>{p.explanation}</div>
              <div className="raw">
                Centaur values:{" "}
                {Object.entries(p.raw)
                  .map(([k, v]) => `${k} = ${rawText(v)}`)
                  .join(", ")}
              </div>
            </div>
          ))}
        </div>
      ))}
      <h3>Hard rules</h3>
      <ul className="rules">
        {audit.hardFails.map((r) => (
          <li key={r.code} className={r.fired ? "fired" : "notfired"}>
            {r.fired ? "FIRED, hard fail: " : "Not fired, hard fail: "}
            {r.label} <span className="mono small">({r.detail})</span>
          </li>
        ))}
        {audit.hardCautions.map((r) => (
          <li key={r.code} className={r.fired ? "fired" : "notfired"}>
            {r.fired ? "FIRED, hard caution: " : "Not fired, hard caution: "}
            {r.label} <span className="mono small">({r.detail})</span>
          </li>
        ))}
      </ul>
      {!audit.hardFails.some((r) => r.fired) && !audit.hardCautions.some((r) => r.fired) && <p className="small">No hard fail or hard caution fired.</p>}
    </div>
  );
}
