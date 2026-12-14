"use client";
import { useState } from "react";
import { ICONS } from "@/components/Shell";
import { fmtTime, useApi } from "@/components/ui";
import { SplitBar } from "@/components/pegasus";
import type { RecapData } from "@/lib/pegasus/service";

const TOOLS = [
  { href: "/portfolio", icon: "portfolio", name: "Portfolio Check", q: "Are the traders I follow with me or against me?", what: "Type your holdings. See who holds each one, on which side, and how their calls on it went." },
  { href: "/backtest", icon: "backtest", name: "Copy Backtest", q: "Would copying the top traders have paid?", what: "Pick traders on one period, replay their next calls with $100 each, compare with everyone else." },
  { href: "/check", icon: "check", name: "Check a Post", q: "Did they actually take this trade?", what: "Paste an X or Telegram link. Get the trade Centaur read from it and how it has done since." },
  { href: "/wrapped", icon: "wrapped", name: "Trader Wrapped", q: "What did this trader's year look like?", what: "Best and worst call, favourite asset, longest streak, and the habit that defines them." },
  { href: "/play", icon: "play", name: "Follow or Fade", q: "Can you tell a good call from a bad one?", what: "Ten real calls a day with the trader hidden. Follow or fade, then see who it was." },
  { href: "/recap", icon: "recap", name: "Daily Recap", q: "What did traders do in the last 24 hours?", what: "What they piled into, what they got out of, and the latest calls as they came in." },
  { href: "/talk", icon: "talk", name: "Talk vs Trade", q: "Do they trade what they post?", what: "How often a posted opinion turned into a real position within a week." },
] as const;

export default function Home() {
  const [h, setH] = useState("");
  const recap = useApi<RecapData>("/api/recap");
  const top = recap.state === "ok" ? recap.data.piledInto.slice(0, 4) : [];
  return (
    <>
      <section className="hero">
        <div className="card" style={{ padding: "1.4rem 1.4rem 1.3rem" }}>
          <h1>See what the traders you follow actually did.</h1>
          <p className="lede">
            Pegasus reads Centaur&apos;s record of public trade calls on X and Telegram, then answers the questions a follower has: am I on the right side, would copying have worked, and did they really take that trade.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const v = h.trim().split(/[\s,;]+/).filter(Boolean).join(",");
              if (v) window.location.href = `/portfolio?h=${encodeURIComponent(v)}`;
            }}
          >
            <label htmlFor="hero-h" className="sr-only">
              Your holdings
            </label>
            <input id="hero-h" type="text" value={h} onChange={(e) => setH(e.target.value)} placeholder="What do you hold? BTC SOL NVDA" autoComplete="off" maxLength={200} />
            <button type="submit" className="btn primary">
              Check my portfolio
            </button>
          </form>
        </div>
        <a className="card" href="/recap" style={{ color: "inherit", textDecoration: "none", display: "flex", flexDirection: "column" }}>
          <div className="card-head">
            <h2>Most opened in the last 24 hours</h2>
            <span className="meta">{recap.state === "ok" ? `${recap.data.events} trades, ${recap.data.traders} traders` : "Loading"}</span>
          </div>
          {recap.state === "ok" && top.length === 0 && <div className="state">No new positions in the last 24 hours.</div>}
          {recap.state === "error" && <div className="state">{recap.message}</div>}
          <div style={{ display: "grid", gap: ".75rem" }}>
            {top.map((a) => (
              <div key={a.assetId} style={{ display: "grid", gridTemplateColumns: "4.5rem 1fr", alignItems: "center", gap: ".7rem" }}>
                <b className="mono" style={{ fontSize: "1.05rem" }}>
                  {a.symbol}
                </b>
                <SplitBar long={a.openLong} short={a.openShort} />
              </div>
            ))}
          </div>
          {recap.state === "ok" && <div className="small muted" style={{ marginTop: "auto", paddingTop: ".8rem" }}>Read from the Centaur feed at {fmtTime(recap.freshness.fetchedAt)}. Open the full recap.</div>}
        </a>
      </section>

      <h2>Seven tools on one record</h2>
      <div className="hub">
        {TOOLS.map((t) => (
          <a key={t.href} className="card" href={t.href}>
            <span className="feat">
              {ICONS[t.icon]}
              {t.name}
            </span>
            <span className="q">{t.q}</span>
            <span className="small muted">{t.what}</span>
          </a>
        ))}
      </div>
      <p className="p-note" style={{ marginTop: "1rem" }}>
        Centaur sees only the trades a trader chose to post. Nothing here is a full trading record or financial advice.
      </p>
    </>
  );
}
