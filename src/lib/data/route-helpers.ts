import "server-only";
import { NextResponse } from "next/server";
import { CentaurError } from "@/lib/centaur/errors";
import { dataMode } from "@/lib/centaur/client";
import type { WindowKey } from "@/lib/audit/score";
import type { ApiErr, Freshness } from "./types";
import { sampleStart } from "./service";

/** Thesis feedback control: live mode only, on unless THESIS_FEEDBACK_ENABLED is set to something else. */
export function feedbackEnabled(): boolean {
  if (dataMode() !== "live") return false;
  const flag = process.env.THESIS_FEEDBACK_ENABLED?.trim();
  return flag === undefined || flag === "" || flag === "1" || flag === "true";
}

export function parseWindow(v: string | null): WindowKey {
  return v === "1D" || v === "7D" || v === "30D" ? v : "30D";
}

export function ok<T>(data: T, freshness: Freshness) {
  return NextResponse.json({ ok: true, data, freshness }, { headers: { "cache-control": "no-store" } });
}

export function fail(e: unknown, window: WindowKey | null = null) {
  const freshness: Freshness = {
    source: dataMode(),
    fetchedAt: new Date().toISOString(),
    stale: false,
    staleReason: null,
    window,
    sampleStart: sampleStart(),
  };
  if (e instanceof CentaurError) {
    // An ambiguous reference is an expected, handled outcome (the body carries the candidates),
    // so it is answered with 200 and ok: false rather than surfacing as a browser console error.
    const status = e.status === 404 ? 404 : e.kind === "ambiguous_identifier" ? 200 : e.kind === "rate_limited" ? 429 : 502;
    const body: ApiErr = {
      ok: false,
      error: { kind: e.kind, code: e.code, message: e.publicMessage(), candidates: e.candidates.map((c) => ({ id: c.id, name: c.name, slug: c.slug })) },
      freshness,
    };
    return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
  }
  console.error("[route] unexpected error", e instanceof Error ? e.message : "unknown");
  const body: ApiErr = { ok: false, error: { kind: "unknown", code: "INTERNAL", message: "Something went wrong on the server." }, freshness };
  return NextResponse.json(body, { status: 500 });
}
