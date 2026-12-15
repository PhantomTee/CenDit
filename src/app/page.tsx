"use client";
import { useState } from "react";
import { ICONS } from "@/components/Shell";
import { fmtTime, useApi } from "@/components/ui";
import { Side, SplitBar } from "@/components/pegasus";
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

type Call = RecapData["latest"][number];

const DID: Record<string, string> = { open: "opened", increase: "added to", decrease: "cut", close: "closed" };

/** What Pegasus does, in order, shown on the newest call in the feed that links to its post. */
function HowItWorks({ call }: { call: Call | undefined }) {
  const where = call?.url && new URL(call.url).hostname.endsWith("t.me") ? "Telegram" : "X";
  return (
    <section className="card how" aria-labelledby="how">
      <div className="card-head">
        <h2 id="how">How it works</h2>
        {call && <span className="meta">Shown on a call from the last 24 hours</span>}
      </div>
      <ol>
        <li>
          <h3>A trader posts a trade</h3>
          <p>They say in public, on X or Telegram, what they bought or sold.</p>
          {call?.url && (
            <div className="eg">
              <a href={`/wrapped/${call.traderId}`}>{call.trader}</a> posted on {where}, {fmtTime(call.at)}.{" "}
              <a href={call.url} target="_blank" rel="noopener noreferrer">
                See the post
              </a>
            </div>
          )}
        </li>
        <li>
          <h3>Centaur records it</h3>
          <p>Centaur is the data service behind Pegasus. It reads the post, logs the trade and follows the price after it.</p>
          {call && (
            <div className="eg">
              <Side d={call.direction} /> <b className="mono">{call.symbol}</b> {DID[call.type] ?? call.type}
            </div>
          )}
        </li>
        <li>
          <h3>Pegasus answers your question</h3>
          <p>Did they take the trade? Did it make money? Are they on your side? Each tool below answers one.</p>
          {call?.url && (
            <div className="eg">
              <a href={`/check?url=${encodeURIComponent(call.url)}`}>Check this post in Pegasus</a>
            </div>
          )}
        </li>
      </ol>
      <p className="p-note">
        <b>Long</b> means they profit if the price goes up. <b>Short</b> means they profit if it goes down.
      </p>
    </section>
  );
}

export default function Home() {
  const [h, setH] = useState("");
  const recap = useApi<RecapData>("/api/recap");
  const top = recap.state === "ok" ? recap.data.piledInto.slice(0, 4) : [];
  const latest = recap.state === "ok" ? recap.data.latest.filter((c) => c.url) : [];
  const call = latest.find((c) => c.type === "open") ?? latest[0];
  return (
    <>
      <section className="hero">
        <div className="card" style={{ padding: "1.4rem 1.4rem 1.3rem" }}>
          <h1>Pegasus shows what the traders you follow actually did.</h1>
          <p className="lede">
            Traders post their trades on X and Telegram. Pegasus is a free website that looks those trades up and shows you who made them, which way they bet, and how they turned out. Stocks and crypto, no account needed.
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

      <HowItWorks call={call} />

      <h2>What you can do here</h2>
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
