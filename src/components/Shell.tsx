"use client";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ApiResponse, LeaderboardData } from "@/lib/data/types";
import { CommandPalette } from "./CommandPalette";

/* ------------------------------ Icons ------------------------------ */

const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export const ICONS: Record<string, ReactNode> = {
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
  { href: "/", label: "Leaderboard", icon: "board" },
  { href: "/map", label: "Position map", icon: "map" },
  { href: "/search", label: "Search", icon: "search" },
  { href: "/theses", label: "Theses", icon: "theses" },
  { href: "/signals", label: "Signals", icon: "signals" },
  { href: "/simulator", label: "Paper copy", icon: "copy" },
  { href: "/compare", label: "Compare", icon: "compare" },
  { href: "/watchlist", label: "Watchlist", icon: "watch" },
  { href: "/methodology", label: "Methodology", icon: "method" },
] as const;

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Two bars: the headline number and the audited one beside it. */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <rect x="2" y="2" width="6" height="16" rx="1.5" style={{ fill: "var(--signal)" }} />
      <rect x="12" y="9" width="6" height="9" rx="1.5" style={{ fill: "var(--pass)" }} />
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
        <strong>Centaur Audit</strong>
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
      <a className="row" href="/methodology">
        <span>How the score works</span>
      </a>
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
        <a className="mark" href="/" aria-label="Centaur Audit leaderboard">
          <BrandMark />
          <span className="rail-label" aria-hidden="true">
            Centaur Audit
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

const TABS = ["/", "/map", "/search", "/signals"] as const;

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
            {s.label === "Position map" ? "Map" : s.label}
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

/** Figures from the cached 30D leaderboard: the same read the leaderboard screen uses. */
export function TopBar({ sample }: { sample: boolean }) {
  const [lb, setLb] = useState<{ data: LeaderboardData; fetchedAt: string } | null>(null);
  useEffect(() => {
    let alive = true;
    fetch("/api/leaderboard?window=30D", { cache: "no-store" })
      .then(async (r) => (await r.json()) as ApiResponse<LeaderboardData>)
      .then((b) => alive && b.ok && setLb({ data: b.data, fetchedAt: b.freshness.fetchedAt }))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const stats = useMemo(() => {
    if (!lb) return null;
    const rows = lb.data.rows;
    const pass = rows.filter((r) => r.audit.band === "Pass").length;
    const fail = rows.filter((r) => r.audit.band === "Fail").length;
    const fall = [...rows].sort((a, b) => b.auditedRank - b.headlineRank - (a.auditedRank - a.headlineRank))[0];
    const cov = rows.map((r) => r.input.windows["30D"].coverageRatio).filter((x): x is number => typeof x === "number").sort((a, b) => a - b);
    const medCov = cov.length ? cov[Math.floor(cov.length / 2)] : null;
    return { n: rows.length, pass, fail, fall, medCov };
  }, [lb]);

  return (
    <header className="topbar">
      <a className="brand" href="/">
        Centaur Audit
      </a>
      <div className="ticks" aria-label="Audit summary, 30 day window">
        <div className="tick big">
          <span className="k">Audited, 30D</span>
          <span className="v">{stats ? stats.n : "--"}</span>
        </div>
        <div className="tick">
          <span className="k">Pass</span>
          <span className="v" style={{ color: "var(--pass)" }}>
            {stats ? stats.pass : "--"}
          </span>
        </div>
        <div className="tick">
          <span className="k">Fail</span>
          <span className="v" style={{ color: "var(--fail)" }}>
            {stats ? stats.fail : "--"}
          </span>
        </div>
        <div className="tick hide-phone">
          <span className="k">Median coverage</span>
          <span className="v">{stats?.medCov != null ? `${Math.round(stats.medCov * 100)}%` : "--"}</span>
        </div>
        {stats?.fall && stats.fall.auditedRank > stats.fall.headlineRank && (
          <a className="tick-inline hide-phone" href={`/trader/${stats.fall.identity.traderId}`} style={{ textDecoration: "none" }}>
            Biggest fall <b>{stats.fall.identity.name}</b>
            <b>
              #{stats.fall.headlineRank} by return, #{stats.fall.auditedRank} by trust
            </b>
          </a>
        )}
        <span className="tick-inline">
          <i className={`dot ${sample ? "sample" : "live"}`} aria-hidden="true" />
          {sample ? "Sample data, not live" : "Live Centaur data"}
        </span>
      </div>
      <div className="end">
        {lb && (
          <div className="tick hide-phone">
            <span className="k">Fetched</span>
            <span className="v">{fmtUtc(lb.fetchedAt)}</span>
          </div>
        )}
        <CommandPalette />
      </div>
    </header>
  );
}
