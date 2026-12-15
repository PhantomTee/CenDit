import type { Metadata, Viewport } from "next";
import "./globals.css";
import { dataMode } from "@/lib/centaur/client";
import { Geist, JetBrains_Mono } from "next/font/google";
import { Intro } from "@/components/Intro";
import { INTRO_SCRIPT } from "@/lib/intro";
import { Rail, THEME_SCRIPT, TopBar } from "@/components/Shell";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Pegasus - See what the traders you follow actually did",
  description: "Pegasus is a free website that looks up the trades people post on X and Telegram and shows how they turned out. Check your portfolio, backtest copying, check a post, Trader Wrapped, Follow or Fade, the daily recap and Talk vs Trade.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sample = dataMode() === "sample";
  return (
    <html lang="en" className={`${geist.variable} ${jbmono.variable}`} suppressHydrationWarning>
      <body>
        {/*
          These run before anything below them is painted. They sit in <body>, not <head>: webpack removes
          its own <script> tags from <head> as chunks load, and when that happened while React was walking
          <head> to reach these, hydration failed (error 418) and the whole page was drawn again.
        */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        <noscript>
          <style>{".intro{display:none}"}</style>
        </noscript>
        <Intro />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Rail sample={sample} />
        <div className="app">
          <TopBar sample={sample} />
          <main id="main">{children}</main>
          <footer className="site-footer">
            <p>
              Pegasus is built on <a href="https://docs.centaur.io">Centaur</a>, which turns public trade calls on X and Telegram into tracked positions.
              Centaur sees only trades a trader chose to share. It is not a complete trading record, and neither Centaur nor Pegasus gives financial
              advice. Stances, backtests, personas, follow-through rates and game scores are Pegasus computations, not Centaur fields.
            </p>
            <p>
              Returns are percentage moves at fixed 1D, 7D and 30D snapshots after a position opened. They are not realised profit and not fee-net. A
              backtest is a replay of past calls, not a forecast.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
