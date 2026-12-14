"use client";
import { usePathname } from "next/navigation";

export const NAV_LINKS = [
  ["/", "Home"],
  ["/portfolio", "Portfolio Check"],
  ["/backtest", "Copy Backtest"],
  ["/check", "Check a Post"],
  ["/wrapped", "Trader Wrapped"],
  ["/play", "Follow or Fade"],
  ["/recap", "Daily Recap"],
  ["/talk", "Talk vs Trade"],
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
