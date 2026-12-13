import type { Metadata, Viewport } from "next";
import "./globals.css";
import { dataMode } from "@/lib/centaur/client";
import { Nav } from "@/components/Nav";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: "Centaur Audit - Do not copy the headline. Audit the trader.",
  description: "Re-ranks public social traders by a transparent Audit Score built on Centaur data.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const sample = dataMode() === "sample";
  return (
    <html lang="en">
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {sample && (
          <div className="banner sample" role="status">
            Sample data, no Centaur API key configured. Live data loads automatically when a key is set.
          </div>
        )}
        <header className="site-header">
          <div className="inner">
            <a className="brand" href="/">
              Centaur Audit<span>Do not copy the headline. Audit the trader.</span>
            </a>
            <Nav />
          </div>
        </header>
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
      </body>
    </html>
  );
}
