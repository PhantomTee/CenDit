"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ApiResponse, TraderSearchData, TraderSearchResult } from "@/lib/data/types";
import { normaliseSearch, SEARCH_MAX_LENGTH } from "@/lib/search";
import { NAV_LINKS } from "./Nav";
import { Avatar } from "./ui";

type Item = { key: string; href: string; group: "Go to" | "Traders"; label: string; trader?: TraderSearchResult };

/** Ctrl+K or Cmd+K anywhere: jump to a screen or open any trader's receipt from the Centaur trader directory. */
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [traders, setTraders] = useState<TraderSearchResult[]>([]);
  const [status, setStatus] = useState<string>("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const seq = useRef(0);

  const show = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    setOpen(false);
    setText("");
    setTraders([]);
    setStatus("");
    opener.current?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (open) hide();
        else show();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, show, hide]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    const q = normaliseSearch(text);
    setActive(0);
    if (!q) {
      setTraders([]);
      setStatus("");
      return;
    }
    const mine = ++seq.current;
    setStatus("Searching the Centaur trader directory");
    const t = setTimeout(() => {
      fetch(`/api/traders/search?q=${encodeURIComponent(q)}`, { cache: "no-store" })
        .then(async (r) => (await r.json()) as ApiResponse<TraderSearchData>)
        .then((body) => {
          if (mine !== seq.current) return;
          if (body.ok) {
            setTraders(body.data.results);
            setStatus(body.data.results.length ? `${body.data.results.length} traders found` : `No trader matches "${q}"`);
          } else setStatus(body.error.message);
        })
        .catch(() => mine === seq.current && setStatus("Could not reach the Centaur Audit server."));
    }, 300);
    return () => clearTimeout(t);
  }, [text]);

  const needle = text.trim().toLowerCase();
  const pages: Item[] = NAV_LINKS.filter(([, label]) => !needle || label.toLowerCase().includes(needle)).map(([href, label]) => ({
    key: `p${href}`,
    href,
    group: "Go to",
    label,
  }));
  const people: Item[] = traders.map((t) => ({ key: `t${t.traderId}`, href: `/trader/${t.traderId}`, group: "Traders", label: t.name, trader: t }));
  const items = [...people, ...pages];

  const go = (i: number) => {
    const it = items[i];
    if (it) window.location.href = it.href;
  };

  return (
    <>
      <button type="button" className="kbd-btn" onClick={show} aria-haspopup="dialog" aria-label="Find a trader or screen">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="M20 20l-4.2-4.2" />
        </svg>
        <span className="label-long">Find a trader</span>
        <kbd>Ctrl K</kbd>
      </button>
      {open && (
        <div className="palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && hide()}>
          <div className="palette" role="dialog" aria-modal="true" aria-label="Find a trader or screen">
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls={listId}
              aria-activedescendant={items[active] ? `${listId}-${items[active].key}` : undefined}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              maxLength={SEARCH_MAX_LENGTH}
              placeholder="Trader name, @handle or screen"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  hide();
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(items.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  go(active);
                } else if (e.key === "Tab") {
                  e.preventDefault();
                }
              }}
            />
            <ul id={listId} role="listbox" aria-label="Results">
              {items.map((it, i) => (
                <li key={it.key} role="presentation">
                  {(i === 0 || items[i - 1].group !== it.group) && (
                    <div className="group" role="presentation">
                      {it.group}
                    </div>
                  )}
                  <a
                    id={`${listId}-${it.key}`}
                    role="option"
                    aria-selected={i === active}
                    href={it.href}
                    tabIndex={-1}
                    onMouseEnter={() => setActive(i)}
                  >
                    {it.trader ? (
                      <>
                        <Avatar name={it.trader.name} url={it.trader.avatarUrl} />
                        <span>{it.label}</span>
                        {it.trader.handle && <span className="handle">@{it.trader.handle}</span>}
                        <span className="muted small" style={{ marginLeft: "auto" }}>
                          {it.trader.platform === "TELEGRAM" ? "Telegram" : it.trader.platform ?? ""}
                        </span>
                      </>
                    ) : (
                      <span>{it.label}</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
            <div className="hint" aria-live="polite">
              <span>{status || "Type 2 or more letters to search every trader Centaur tracks"}</span>
              <span className="end">
                <kbd>Enter</kbd> open <kbd>Esc</kbd> close
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
