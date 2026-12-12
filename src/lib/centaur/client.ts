import "server-only";
/**
 * The only module that talks to Centaur.
 * Reads CENTAUR_API_KEY from the server environment, sets x-api-key, never logs the key,
 * never exposes it to the browser. Falls back to the labelled sample transport when unset.
 */
import { CentaurError, classify, type AmbiguousCandidate } from "./errors";
import type { Envelope, ErrorEnvelope } from "./types";
import { sampleTransport } from "./sample";

export type DataMode = "live" | "sample";
type Query = Record<string, string | number | boolean | undefined | null | (string | number)[]>;

export interface Transport {
  get<T>(path: string, query?: Query): Promise<Envelope<T>>;
  post<T>(path: string, body: unknown): Promise<Envelope<T>>;
}

const DEFAULT_BASE = "https://api.centaur.io/v2";
const TIMEOUT_MS = 20_000;

/** Process-wide back-off after a 429, on globalThis so all routes share it. No call is made until it passes. */
const g = globalThis as unknown as { __centaurBackoff?: { until: number } };
g.__centaurBackoff ??= { until: 0 };
const backoff = g.__centaurBackoff;

function apiKey(): string | null {
  const k = process.env.CENTAUR_API_KEY;
  return k && k.trim().length > 0 ? k.trim() : null;
}

export function dataMode(): DataMode {
  return apiKey() ? "live" : "sample";
}

function buildUrl(base: string, path: string, query?: Query): string {
  const url = new URL(base.replace(/\/$/, "") + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, Array.isArray(v) ? v.join(",") : String(v));
    }
  }
  return url.toString();
}

async function parseError(res: Response): Promise<CentaurError> {
  let code = `HTTP_${res.status}`;
  let message = res.statusText || "Request failed";
  let requestId: string | null = null;
  let candidates: AmbiguousCandidate[] = [];
  try {
    const body = (await res.json()) as Partial<ErrorEnvelope>;
    if (body.error) {
      code = body.error.code ?? code;
      message = body.error.message ?? message;
      const c = body.error.details?.candidates;
      if (Array.isArray(c)) candidates = c as AmbiguousCandidate[];
    }
    requestId = body.requestId ?? null;
  } catch {
    /* non-JSON error body */
  }
  const ra = res.headers.get("retry-after");
  const retryAfterSeconds = ra && /^\d+$/.test(ra) ? Number(ra) : null;
  return new CentaurError({ kind: classify(res.status, code), status: res.status, code, message, requestId, retryAfterSeconds, candidates });
}

async function request<T>(method: "GET" | "POST", path: string, query?: Query, body?: unknown, baseOverride?: string): Promise<Envelope<T>> {
  const key = apiKey();
  if (!key) throw new CentaurError({ kind: "not_configured", status: 0, code: "NOT_CONFIGURED", message: "CENTAUR_API_KEY is not set" });
  if (Date.now() < backoff.until) {
    throw new CentaurError({
      kind: "rate_limited",
      status: 429,
      code: "RATE_LIMITED",
      message: "Backing off after a previous 429",
      retryAfterSeconds: Math.ceil((backoff.until - Date.now()) / 1000),
    });
  }
  const base = baseOverride ?? process.env.CENTAUR_API_BASE?.trim() ?? DEFAULT_BASE;
  const url = buildUrl(base || DEFAULT_BASE, path, query);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: { "x-api-key": key, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    throw new CentaurError({ kind: aborted ? "signal_timeout" : "network", status: 0, code: aborted ? "CLIENT_TIMEOUT" : "NETWORK", message: aborted ? "Request timed out" : "Network error" });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const err = await parseError(res);
    if (err.kind === "rate_limited") {
      // Back off: honour Retry-After, otherwise wait 15 minutes. Never retry in a loop.
      backoff.until = Date.now() + (err.retryAfterSeconds ?? 900) * 1000;
    }
    // Log method, path and code only. Never the key, never the full URL with query values.
    console.warn(`[centaur] ${method} ${path} -> ${res.status} ${err.code}${err.requestId ? ` requestId=${err.requestId}` : ""}`);
    throw err;
  }
  return (await res.json()) as Envelope<T>;
}

const liveTransport: Transport = {
  get: <T>(path: string, query?: Query) => request<T>("GET", path, query),
  post: <T>(path: string, body: unknown) => request<T>("POST", path, undefined, body),
};

export function centaur(): Transport {
  return dataMode() === "live" ? liveTransport : sampleTransport;
}

/** GET https://api.centaur.io/healthz. The OpenAPI spec serves health at the service root, not under /v2. */
export async function healthCheck(): Promise<{ ok: boolean; status: number; mode: DataMode }> {
  const mode = dataMode();
  if (mode === "sample") return { ok: true, status: 200, mode };
  try {
    const base = (process.env.CENTAUR_API_BASE?.trim() || DEFAULT_BASE).replace(/\/v\d+\/?$/, "");
    const res = await fetch(`${base}/healthz`, { cache: "no-store", headers: { "x-api-key": apiKey() ?? "" } });
    return { ok: res.ok, status: res.status, mode };
  } catch {
    return { ok: false, status: 0, mode };
  }
}

export function rateLimitBlockedUntil(): number | null {
  return backoff.until > Date.now() ? backoff.until : null;
}
