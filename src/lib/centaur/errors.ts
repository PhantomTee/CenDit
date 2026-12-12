/** Typed Centaur errors. Never carries the API key. */
export type CentaurErrorKind =
  | "unauthorized"
  | "forbidden"
  | "ambiguous_identifier"
  | "validation"
  | "rate_limited"
  | "signal_prices_unavailable"
  | "signal_timeout"
  | "unavailable"
  | "network"
  | "not_configured"
  | "unknown";

export interface AmbiguousCandidate {
  id: number;
  name: string;
  slug: string | null;
  assetClass?: string | null;
}

export class CentaurError extends Error {
  readonly kind: CentaurErrorKind;
  readonly status: number;
  readonly code: string;
  readonly requestId: string | null;
  readonly retryAfterSeconds: number | null;
  readonly candidates: AmbiguousCandidate[];

  constructor(opts: {
    kind: CentaurErrorKind;
    status: number;
    code: string;
    message: string;
    requestId?: string | null;
    retryAfterSeconds?: number | null;
    candidates?: AmbiguousCandidate[];
  }) {
    super(opts.message);
    this.name = "CentaurError";
    this.kind = opts.kind;
    this.status = opts.status;
    this.code = opts.code;
    this.requestId = opts.requestId ?? null;
    this.retryAfterSeconds = opts.retryAfterSeconds ?? null;
    this.candidates = opts.candidates ?? [];
  }

  /** Safe, user-facing description. */
  publicMessage(): string {
    switch (this.kind) {
      case "unauthorized":
        return this.code === "API_KEY_OWNER_INELIGIBLE"
          ? "The Centaur account that owns this key is inactive or its email is unverified."
          : "The Centaur API key is missing or invalid.";
      case "forbidden":
        return `The Centaur key lacks the scope for this read, or the account is restricted (${this.code}).`;
      case "ambiguous_identifier":
        return `That reference matches more than one entity. Pick one: ${this.candidates.map((c) => `${c.name} (id ${c.id})`).join(", ")}.`;
      case "rate_limited":
        return "Centaur rate limit reached. Showing cached data while backing off.";
      case "signal_prices_unavailable":
        return "Signal prices are unavailable right now (503 SIGNAL_PRICES_UNAVAILABLE).";
      case "signal_timeout":
        return "The signal view timed out (504 SIGNAL_TIMEOUT).";
      case "unavailable":
        return "Centaur is temporarily unavailable.";
      case "network":
        return "Could not reach Centaur.";
      case "not_configured":
        return "No Centaur API key is configured.";
      default:
        return `Centaur returned an error (${this.code}).`;
    }
  }
}

export function classify(status: number, code: string): CentaurErrorKind {
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 422 && code === "AMBIGUOUS_IDENTIFIER") return "ambiguous_identifier";
  if (status === 422 || status === 400) return "validation";
  if (status === 429) return "rate_limited";
  if (status === 503 && code === "SIGNAL_PRICES_UNAVAILABLE") return "signal_prices_unavailable";
  if (status === 504 && code === "SIGNAL_TIMEOUT") return "signal_timeout";
  if (status === 504) return "signal_timeout";
  if (status >= 500) return "unavailable";
  return "unknown";
}
