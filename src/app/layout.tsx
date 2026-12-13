import type { Metadata, Viewport } from "next";
import "./globals.css";
import { dataMode } from "@/lib/centaur/client";
import { Geist, JetBrains_Mono } from "next/font/google";
import { Rail, THEME_SCRIPT, TopBar } from "@/components/Shell";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const jbmono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jbmono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Centaur Audit - Do not copy the headline. Audit the trader.",
  description: "Re-ranks public social traders by a transparent Audit Score built on Centaur data.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sample = dataMode() === "sample";
  return (
    <html lang="en" className={`${geist.variable} ${jbmono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Rail sample={sample} />
        <div className="app">
          {sample && (
            <div className="banner sample" role="status">
              Sample data. No Centaur API key is set, so every number here is made up for the demo.
            </div>
          )}
          <TopBar sample={sample} />
          <main id="main">{children}</main>
          <footer className="site-footer">
            <p>
              Data from <a href="https://docs.centaur.io">Centaur</a>, which tracks public trade calls from X and Telegram. Centaur measures only trades a
              trader chose to share publicly. It is not a complete trading record, it does not execute trades, holds no custody, and gives no financial
              advice. Neither does Centaur Audit. Audit Scores, verdicts, Thesis Strength and simulations are Centaur Audit computations, not Centaur fields.
            </p>
            <p>
              Returns are percentage returns at fixed 1D, 7D and 30D snapshots after a position opened. They are not realised profit, not fee-net and not
              portfolio return.
            </p>
          </footer>
        </div>
      </body>
    </html>
  );
}
