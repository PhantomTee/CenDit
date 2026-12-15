"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ApiResponse } from "@/lib/data/types";
import { CommandPalette } from "./CommandPalette";

/* ------------------------------ Icons ------------------------------ */

const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const ICONS: Record<string, ReactNode> = {
  home: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M3 11l9-7 9 7M5 10v10h14V10" />
    </svg>
  ),
  portfolio: (
    <svg viewBox="0 0 24 24" {...S}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2M3 13h18" />
    </svg>
  ),
  backtest: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M3 20h18M4 16l5-5 4 3 7-8" />
      <path d="M15 6h5v5" />
    </svg>
  ),
  check: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
    </svg>
  ),
  wrapped: (
    <svg viewBox="0 0 24 24" {...S}>
      <rect x="4" y="3" width="16" height="18" rx="2.5" />
      <path d="M8 8h8M8 12h5M8 16h8" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M12 3v18M5 8l-2 4 2 4M19 8l2 4-2 4" />
      <path d="M8 12h-4M20 12h-4" />
    </svg>
  ),
  recap: (
    <svg viewBox="0 0 24 24" {...S}>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18M8 2v4M16 2v4M7 14h4M7 17h7" />
    </svg>
  ),
  talk: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M4 5h11v8H8l-4 3z" />
      <path d="M15 9h5v8l-3-2h-6v-2" />
    </svg>
  ),
  board: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  map: (
    <svg viewBox="0 0 24 24" {...S}>
      <circle cx="7" cy="8" r="3.5" />
      <circle cx="16.5" cy="15.5" r="5" />
      <circle cx="17.5" cy="5" r="2" />
      <path d="M9.6 10.2l3.4 2.6M15.3 6.4l-5 1" />
    </svg>
  ),
  search: (
    <svg viewBox="0 0 24 24" {...S}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  ),
  theses: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.6.5 1 1.2 1.1 2V16h5v-.2c.1-.8.5-1.5 1.1-2A6 6 0 0012 3z" />
    </svg>
  ),
  signals: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M2 12h4l3-7 4 14 3-7h6" />
    </svg>
  ),
  copy: (
    <svg viewBox="0 0 24 24" {...S}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </svg>
  ),
  compare: (
    <svg viewBox="0 0 24 24" {...S}>
      <rect x="3" y="4" width="7" height="16" rx="1.5" />
      <rect x="14" y="4" width="7" height="16" rx="1.5" />
    </svg>
  ),
  watch: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />
    </svg>
  ),
  method: (
    <svg viewBox="0 0 24 24" {...S}>
      <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 5v16M8 7h7M8 11h5" />
    </svg>
  ),
  theme: (
    <svg viewBox="0 0 24 24" {...S}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5v17" />
      <path d="M12 3.5a8.5 8.5 0 010 17z" fill="currentColor" stroke="none" />
    </svg>
  ),
  more: (
    <svg viewBox="0 0 24 24" {...S}>
      <circle cx="5" cy="12" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="19" cy="12" r="1.3" />
    </svg>
  ),
};

export const SCREENS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/portfolio", label: "Portfolio Check", icon: "portfolio" },
  { href: "/backtest", label: "Copy Backtest", icon: "backtest" },
  { href: "/check", label: "Check a Post", icon: "check" },
  { href: "/wrapped", label: "Trader Wrapped", icon: "wrapped" },
  { href: "/play", label: "Follow or Fade", icon: "play" },
  { href: "/recap", label: "Daily Recap", icon: "recap" },
  { href: "/talk", label: "Talk vs Trade", icon: "talk" },
] as const;

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Pegasus mark: three rising bars swept back like a wing. */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <path d="M2 18L6 6h3.4L5.4 18z" style={{ fill: "var(--signal)" }} />
      <path d="M7.4 18L11.4 2h3.4l-4 16z" style={{ fill: "var(--signal)", opacity: 0.75 }} />
      <path d="M12.8 18l2.6-9H19l-2.6 9z" style={{ fill: "var(--long)" }} />
    </svg>
  );
}

/* ------------------------------ Theme ------------------------------ */

type ThemePick = "dark" | "light" | "system";
const THEME_KEY = "ca-theme";

/** Runs in <head> before paint so the page never flashes the wrong theme. */
export const THEME_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_KEY}")||"system";var t=p==="system"?(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):p;document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="dark";}})();`;

function useTheme(): [ThemePick, (p: ThemePick) => void] {
  const [pick, setPick] = useState<ThemePick>("system");
  useEffect(() => {
    const saved = (localStorage.getItem(THEME_KEY) as ThemePick | null) ?? "system";
    setPick(saved);
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: light)");
    const apply = () => {
      document.documentElement.dataset.theme = pick === "system" ? (mq.matches ? "light" : "dark") : pick;
    };
    apply();
    if (pick !== "system") return;
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [pick]);
  return [
    pick,
    (p) => {
      localStorage.setItem(THEME_KEY, p);
      setPick(p);
    },
  ];
}

function AppearanceMenu({ onClose, sample }: { onClose: () => void; sample: boolean }) {
  const [pick, setPick] = useTheme();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const click = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest("[data-menu-trigger]")) onClose();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("mousedown", click);
    };
  }, [onClose]);
  return (
    <div className="menu" ref={ref} role="dialog" aria-label="Appearance and shortcuts">
      <div className="row">
        <strong>Pegasus</strong>
        <span className="muted">{sample ? "sample data" : "live data"}</span>
      </div>
      <hr />
      <div className="row" style={{ paddingBottom: 0 }}>
        <span>Appearance</span>
      </div>
      <div className="themes" role="group" aria-label="Appearance">
        {(["dark", "light", "system"] as const).map((p) => (
          <button key={p} type="button" aria-pressed={pick === p} onClick={() => setPick(p)}>
            {p === "dark" ? "Dark" : p === "light" ? "Light" : "System"}
          </button>
        ))}
      </div>
      <div className="row">
        <span>Find a trader</span>
        <span className="muted">Ctrl K</span>
      </div>
      <a className="row" href="https://docs.centaur.io" rel="noreferrer">
        <span>Centaur API docs</span>
      </a>
    </div>
  );
}

/* ------------------------------ Rail and phone nav ------------------------------ */

export function Rail({ sample }: { sample: boolean }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  return (
    <>
      <nav className={`rail${menu ? " open" : ""}`} aria-label="Main">
        <a className="mark" href="/" aria-label="Pegasus home">
          <BrandMark />
          <span className="rail-label" aria-hidden="true">
            Pegasus
          </span>
        </a>
        {SCREENS.map((s) => (
          <a key={s.href} className="rail-link" href={s.href} aria-current={isActive(path, s.href) ? "page" : undefined}>
            <span aria-hidden="true" style={{ display: "contents" }}>
              {ICONS[s.icon]}
            </span>
            <span className="rail-label">{s.label}</span>
          </a>
        ))}
        <span className="spacer" />
        <button type="button" className="rail-link" data-menu-trigger aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          <span aria-hidden="true" style={{ display: "contents" }}>
            {ICONS.theme}
          </span>
          <span className="rail-label">Appearance</span>
        </button>
      </nav>
      {menu && <AppearanceMenu onClose={() => setMenu(false)} sample={sample} />}
      <TabBar sample={sample} />
    </>
  );
}

const TABS = ["/", "/portfolio", "/play", "/check"] as const;
const SHORT: Record<string, string> = { "/portfolio": "Portfolio", "/play": "Play", "/check": "Check" };

function TabBar({ sample }: { sample: boolean }) {
  const path = usePathname();
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const tabs = SCREENS.filter((s) => (TABS as readonly string[]).includes(s.href));
  const rest = SCREENS.filter((s) => !(TABS as readonly string[]).includes(s.href));
  const restActive = rest.some((s) => isActive(path, s.href));
  return (
    <>
      <nav className="tabbar" aria-label="Main">
        {tabs.map((s) => (
          <a key={s.href} href={s.href} aria-current={isActive(path, s.href) ? "page" : undefined}>
            {ICONS[s.icon]}
            {SHORT[s.href] ?? s.label}
          </a>
        ))}
        <button type="button" aria-expanded={sheet} aria-current={restActive ? "page" : undefined} onClick={() => setSheet(true)}>
          {ICONS.more}
          More
        </button>
      </nav>
      {sheet && (
        <>
          <div className="sheet-backdrop" onClick={() => setSheet(false)} />
          <div className="sheet" role="dialog" aria-label="More screens">
            <div className="grab" />
            {rest.map((s) => (
              <a key={s.href} className="row" href={s.href} aria-current={isActive(path, s.href) ? "page" : undefined}>
                {ICONS[s.icon]}
                {s.label}
              </a>
            ))}
            <a
              className="row"
              href="#appearance"
              data-menu-trigger
              onClick={(e) => {
                e.preventDefault();
                setSheet(false);
                setMenu(true);
              }}
            >
              {ICONS.theme}
              Appearance
            </a>
          </div>
        </>
      )}
      {menu && <AppearanceMenu onClose={() => setMenu(false)} sample={sample} />}
    </>
  );
}

/* ------------------------------ Top bar ------------------------------ */

const fmtUtc = (iso: string) => `${iso.slice(11, 16)} UTC`;

/** Last 24 hours of Centaur activity, from the same read as the Daily Recap screen. */
/**
 * Goes to the page the visitor came from. Someone who landed here from a shared link has no earlier
 * Pegasus page, so it takes them home instead of off the site. It is a plain link to the home page
 * underneath, so it still works before the script loads.
 */
function BackLink() {
  if (usePathname() === "/") return null;
  return (
    <a
      className="back"
      href="/"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const from = document.referrer;
        if (window.history.length < 2 || !from || new URL(from).origin !== window.location.origin) return;
        e.preventDefault();
        window.history.back();
      }}
    >
      <svg viewBox="0 0 24 24" {...S} aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      Back
    </a>
  );
}

export function TopBar({ sample }: { sample: boolean }) {
  const [r, setR] = useState<{ data: RecapLite; fetchedAt: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/recap", { cache: "no-store" })
      .then(async (x) => (await x.json()) as ApiResponse<RecapLite>)
      .then((b) => alive && b.ok && setR({ data: b.data, fetchedAt: b.freshness.fetchedAt }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  const top = r?.data.piledInto[0];
  return (
    <header className="topbar">
      <BackLink />
      <a className="brand" href="/">
        Pegasus
      </a>
      <div className="ticks" aria-label="Last 24 hours on Centaur">
        <div className="tick big">
          <span className="k">Trades, 24h</span>
          <span className="v">{r ? r.data.events : "--"}</span>
        </div>
        <div className="tick hide-phone">
          <span className="k">Traders</span>
          <span className="v">{r ? r.data.traders : "--"}</span>
        </div>
        <div className="tick hide-phone">
          <span className="k">Long share</span>
          <span className="v" style={{ color: "var(--long)" }}>
            {r?.data.longShare != null ? `${Math.round(r.data.longShare)}%` : "--"}
          </span>
        </div>
        {top && (
          <a className="tick-inline hide-phone" href="/recap" style={{ textDecoration: "none" }}>
            Most opened <b>{top.symbol}</b>
            <b>
              {top.openLong} long, {top.openShort} short
            </b>
          </a>
        )}
        <span className="tick-inline">
          <i className={`dot ${sample ? "sample" : "live"}`} aria-hidden="true" />
          <span>
            {sample ? "Sample" : "Live"}
            <span className="hide-phone">{sample ? " data, not live" : " Centaur data"}</span>
          </span>
        </span>
      </div>
      <div className="end">
        {r && (
          <div className="tick hide-phone">
            <span className="k">Fetched</span>
            <span className="v">{fmtUtc(r.fetchedAt)}</span>
          </div>
        )}
        <CommandPalette />
      </div>
    </header>
  );
}

interface RecapLite {
  events: number;
  traders: number;
  longShare: number | null;
  piledInto: { symbol: string; openLong: number; openShort: number }[];
}
