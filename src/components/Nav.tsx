"use client";
import { usePathname } from "next/navigation";

export const NAV_LINKS = [
  ["/", "Leaderboard"],
  ["/map", "Position map"],
  ["/search", "Search"],
  ["/theses", "Theses"],
  ["/signals", "Signals"],
  ["/simulator", "Paper copy"],
  ["/compare", "Compare"],
  ["/watchlist", "Watchlist"],
  ["/methodology", "Methodology"],
] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {NAV_LINKS.map(([href, label]) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <a key={href} href={href} aria-current={active ? "page" : undefined}>
            {label}
          </a>
        );
      })}
    </nav>
  );
}
