"use client";
import { useEffect, useState } from "react";
import type { Band } from "@/lib/audit/score";
import type { ApiResponse, Freshness } from "@/lib/data/types";

/* ------------------------------ Data hook ------------------------------ */

export type Load<T> =
  | { state: "loading" }
  | { state: "error"; message: string; code: string; candidates?: { id: number; name: string; slug: string | null }[] }
  | { state: "ok"; data: T; freshness: Freshness };

export function useApi<T>(url: string | null): Load<T> {
  const [s, setS] = useState<Load<T>>({ state: "loading" });
  useEffect(() => {
    if (!url) return;
    let alive = true;
    setS({ state: "loading" });
    fetch(url, { cache: "no-store" })
      .then(async (r) => {
        const body = (await r.json()) as ApiResponse<T>;
        if (!alive) return;
        if (body.ok) setS({ state: "ok", data: body.data, freshness: body.freshness });
        else setS({ state: "error", message: body.error.message, code: body.error.code, candidates: body.error.candidates });
      })
      .catch(() => alive && setS({ state: "error", message: "Could not reach the Centaur Audit server.", code: "NETWORK" }));
    return () => {
      alive = false;
    };
  }, [url]);
  return s;
}

/* ------------------------------ Formatting ------------------------------ */

export function Num({ v, unit = "", digits = 2, signed = false, color = false }: { v: number | null | undefined; unit?: string; digits?: number; signed?: boolean; color?: boolean }) {
  if (v === null || v === undefined || !Number.isFinite(v)) {
    return (
      <span className="dash" title="Unavailable from Centaur" aria-label="unavailable">
        -
      </span>
    );
  }
  const s = `${signed && v > 0 ? "+" : ""}${v.toFixed(digits)}${unit}`;
  return <span className={color ? (v > 0 ? "pos" : v < 0 ? "neg" : "") : undefined}>{s}</span>;
}

export function Pct({ v, color = true }: { v: number | null | undefined; color?: boolean }) {
  return <Num v={v} unit="%" signed color={color} />;
}

export function Ratio({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <Num v={null} />;
  return <span>{Math.round(v * 100)}%</span>;
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return "unavailable";
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  return new Date(iso).toISOString().slice(0, 10);
}

/* ------------------------------ Badges ------------------------------ */

const SHAPE: Record<Band, string> = { Pass: "●", Caution: "▲", Fail: "■" };

export function BandBadge({ band }: { band: Band | null }) {
  if (!band) return <Num v={null} />;
  return (
    <span className={`badge ${band.toLowerCase()}`}>
      <span className="shape" aria-hidden="true">
        {SHAPE[band]}
      </span>
      {band}
    </span>
  );
}

export function Avatar({ name, url, large = false }: { name: string; url: string | null; large?: boolean }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className={`avatar${large ? " lg" : ""}`} aria-hidden="true">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" width={large ? 56 : 28} height={large ? 56 : 28} referrerPolicy="no-referrer" loading="lazy" />
      ) : (
        initials
      )}
    </span>
  );
}

/* ------------------------------ States ------------------------------ */

export function Loading({ what }: { what: string }) {
  return (
    <div className="state" role="status" aria-live="polite">
      Loading {what} from Centaur…
    </div>
  );
}

export function ErrorState({ message, code }: { message: string; code?: string }) {
  return (
    <div className="state error" role="alert">
      <strong>Unavailable.</strong> {message}
      {code ? <span className="mono small"> ({code})</span> : null}
    </div>
  );
}

export function Empty({ message }: { message: string }) {
  return <div className="state">{message}</div>;
}

export function FreshnessLabel({ f, note }: { f: Freshness; note?: string }) {
  return (
    <>
      {f.stale && (
        <div className="banner stale" role="alert">
          Stale data: Centaur could not be reached ({f.staleReason ?? "upstream error"}). Showing the last good copy from {fmtTime(f.fetchedAt)}.
        </div>
      )}
      <div className="freshness" aria-label="Data freshness">
        <span>
          Source: <strong>{f.source === "live" ? "Centaur API, live" : "Sample data, not live"}</strong>
        </span>
        <span>
          Fetched: <strong>{fmtTime(f.fetchedAt)}</strong>
        </span>
        {f.window && (
          <span>
            Window: <strong>{f.window}</strong>
          </span>
        )}
        {f.sampleStart && (
          <span>
            Positions opened since: <strong>{fmtDate(f.sampleStart)}</strong>
          </span>
        )}
        <span>{note ?? "Returns are percentage returns at fixed 1D, 7D, 30D snapshots, not realised profit, not fee-net, not portfolio return."}</span>
      </div>
    </>
  );
}

export function WindowToggle({ value, onChange, label = "Window" }: { value: string; onChange: (w: "1D" | "7D" | "30D") => void; label?: string }) {
  return (
    <div>
      <span className="small muted" id="win-label" style={{ display: "block", fontSize: ".78rem", marginBottom: ".2rem" }}>
        {label}
      </span>
      <div className="seg" role="group" aria-labelledby="win-label">
        {(["1D", "7D", "30D"] as const).map((w) => (
          <button key={w} type="button" aria-pressed={value === w} onClick={() => onChange(w)}>
            {w}
          </button>
        ))}
      </div>
    </div>
  );
}
