"use client";
import type { ReactNode } from "react";
import { Avatar } from "./ui";

export interface TraderLite {
  id: number;
  name: string;
  handle: string | null;
  platform: "X" | "TELEGRAM" | null;
  avatarUrl: string | null;
  profileUrl: string | null;
}

/** Page header used on every Pegasus screen: what it answers, then the controls. */
export function PageHead({ title, lede, children }: { title: string; lede: ReactNode; children?: ReactNode }) {
  return (
    <div className="p-head">
      <div>
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
      </div>
      {children && <div className="p-controls">{children}</div>}
    </div>
  );
}

export function TraderChip({ t, sub }: { t: TraderLite; sub?: ReactNode }) {
  return (
    <a className="t-chip" href={`/wrapped/${t.id}`}>
      <Avatar name={t.name} url={t.avatarUrl} />
      <span>
        <b>{t.name}</b>
        <span className="muted small">
          {t.handle ? `@${t.handle}` : `#${t.id}`}
          {t.platform ? ` on ${t.platform === "X" ? "X" : "Telegram"}` : ""}
          {sub ? <>, {sub}</> : null}
        </span>
      </span>
    </a>
  );
}

export function Side({ d }: { d: "long" | "short" }) {
  return <span className={`chip ${d === "long" ? "up" : "down"}`}>{d === "long" ? "Long" : "Short"}</span>;
}

export function Signed({ v, unit = "%", digits = 2 }: { v: number | null | undefined; unit?: string; digits?: number }) {
  if (v === null || v === undefined || Number.isNaN(v)) return <span className="muted">n/a</span>;
  const cls = v > 0 ? "pos" : v < 0 ? "neg" : "";
  const s = unit === "$" ? `${v < 0 ? "-" : v > 0 ? "+" : ""}$${Math.abs(v).toFixed(digits)}` : `${v > 0 ? "+" : ""}${v.toFixed(digits)}${unit}`;
  return <span className={`mono ${cls}`}>{s}</span>;
}

/**
 * Running profit in dollars for two series on one time axis. The first series is the
 * one the reader chose; the second is the comparison, drawn quieter.
 */
export function PnlChart({ a, b, labelA, labelB }: { a: { t: string; pnl: number }[]; b: { t: string; pnl: number }[]; labelA: string; labelB: string }) {
  const W = 760;
  const H = 260;
  const pad = { l: 58, r: 14, t: 14, b: 30 };
  const all = [...a, ...b];
  if (a.length < 2) return <div className="state">Not enough calls in the test period to draw a curve.</div>;
  const ts = all.map((p) => Date.parse(p.t));
  const t0 = Math.min(...ts);
  const t1 = Math.max(...ts);
  const vs = [0, ...all.map((p) => p.pnl)];
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const span = hi - lo || 1;
  const x = (t: string) => pad.l + ((Date.parse(t) - t0) / (t1 - t0 || 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / span) * (H - pad.t - pad.b);
  const path = (s: { t: string; pnl: number }[]) => s.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.pnl).toFixed(1)}`).join(" ");
  const fmt = (v: number) => `${v < 0 ? "-" : ""}$${Math.abs(v) >= 1000 ? `${(Math.abs(v) / 1000).toFixed(1)}k` : Math.abs(v).toFixed(0)}`;
  const lastA = a[a.length - 1].pnl;
  const lastB = b.length ? b[b.length - 1].pnl : null;
  const d0 = new Date(t0).toISOString().slice(0, 10);
  const d1 = new Date(t1).toISOString().slice(0, 10);
  return (
    <figure className="pnl">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${labelA} ends at ${fmt(lastA)}${lastB !== null ? `, ${labelB} ends at ${fmt(lastB)}` : ""}`}>
        {[lo, (lo + hi) / 2, hi].map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="grid-line" />
            <text x={pad.l - 8} y={y(v) + 4} className="axis" textAnchor="end">
              {fmt(v)}
            </text>
          </g>
        ))}
        <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} className="zero-line" />
        {b.length > 1 && <path d={path(b)} className="line-b" />}
        <path d={path(a)} className={`line-a ${lastA >= 0 ? "up" : "down"}`} />
        <text x={pad.l} y={H - 8} className="axis">
          {d0}
        </text>
        <text x={W - pad.r} y={H - 8} className="axis" textAnchor="end">
          {d1}
        </text>
      </svg>
      <figcaption className="legend">
        <span>
          <i className={`sw ${lastA >= 0 ? "up" : "down"}`} /> {labelA}
        </span>
        {b.length > 1 && (
          <span>
            <i className="sw quiet" /> {labelB}
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Long against short as one bar, with counts written out. */
export function SplitBar({ long, short, label }: { long: number; short: number; label?: string }) {
  const t = long + short;
  const lp = t ? (long / t) * 100 : 0;
  return (
    <div className="lsbar" aria-label={label ?? `${long} long, ${short} short`}>
      <div className="track">
        {t ? (
          <>
            <span className="l" style={{ width: `${lp}%` }} />
            <span className="s" style={{ width: `${100 - lp}%` }} />
          </>
        ) : (
          <span className="none" />
        )}
      </div>
      <div className="nums small">
        <span className="pos">{long} long</span>
        <span className="neg">{short} short</span>
      </div>
    </div>
  );
}

export function ShareRow({ text, url, image, file }: { text: string; url: string; image?: string; file?: string }) {
  const copy = () => navigator.clipboard?.writeText(`${text}\n${url}`).catch(() => {});
  return (
    <div className="share-row">
      <button type="button" className="btn" onClick={copy}>
        Copy text
      </button>
      {image && (
        <a className="btn" href={image} download={file ?? "pegasus.png"}>
          Download PNG
        </a>
      )}
    </div>
  );
}
