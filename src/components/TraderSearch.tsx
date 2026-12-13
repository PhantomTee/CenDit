"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { ApiResponse, TraderSearchData } from "@/lib/data/types";
import { normaliseSearch, SEARCH_MAX_LENGTH, SEARCH_MIN_LENGTH } from "@/lib/search";
import { Avatar } from "./ui";

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "ok"; data: TraderSearchData }
  | { kind: "error"; message: string };

const DEBOUNCE_MS = 350;

/** Audit any trader Centaur tracks, not only the top 50: Centaur trader directory search, then the receipt. */
export function TraderSearch({ autoFocus = false }: { autoFocus?: boolean }) {
  const [text, setText] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });
  const inputId = useId();
  const resultsId = useId();
  const seq = useRef(0);

  useEffect(() => {
    const q = normaliseSearch(text);
    if (!q) {
      setState({ kind: "idle" });
      return;
    }
    const mine = ++seq.current;
    setState({ kind: "loading" });
    const t = setTimeout(() => {
      fetch(`/api/traders/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then(async (r) => (await r.json()) as ApiResponse<TraderSearchData>)
        .then((body) => {
          if (mine !== seq.current) return;
          setState(body.ok ? { kind: "ok", data: body.data } : { kind: "error", message: body.error.message });
        })
        .catch(() => mine === seq.current && setState({ kind: "error", message: "Could not reach the Centaur Audit server." }));
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  const results = state.kind === "ok" ? state.data.results : [];

  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (results.length === 1) window.location.href = `/trader/${results[0].traderId}`;
      }}
    >
      <label htmlFor={inputId}>Audit any trader Centaur tracks</label>
      <input
        id={inputId}
        type="text"
        inputMode="search"
        autoComplete="off"
        spellCheck={false}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder="Name or @handle"
        value={text}
        autoFocus={autoFocus}
        aria-controls={resultsId}
        onChange={(e) => setText(e.target.value)}
      />
      <div id={resultsId} aria-live="polite" className="search-results">
        {state.kind === "loading" && <p className="small muted">Searching the Centaur trader directory...</p>}
        {state.kind === "error" && <p className="small neg">{state.message}</p>}
        {state.kind === "idle" && text.trim().length > 0 && <p className="small muted">Type at least {SEARCH_MIN_LENGTH} characters.</p>}
        {state.kind === "ok" && results.length === 0 && <p className="small muted">No trader in the Centaur directory matches &quot;{state.data.query}&quot;.</p>}
        {results.length > 0 && (
          <ul>
            {results.map((r) => (
              <li key={r.traderId}>
                <a className="who" href={`/trader/${r.traderId}`}>
                  <Avatar name={r.name} url={r.avatarUrl} />
                  <span>
                    {r.name} {r.handle && <span className="muted small">@{r.handle}</span>}
                    <span className="muted small"> · {r.platform === "TELEGRAM" ? "Telegram" : r.platform ?? "platform unknown"}</span>
                  </span>
                  <span className="small" style={{ marginLeft: "auto" }}>
                    Audit receipt
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {state.kind === "ok" && state.data.hasMore && <p className="small muted">More traders match. Add more of the name to narrow it down.</p>}
      </div>
    </form>
  );
}
