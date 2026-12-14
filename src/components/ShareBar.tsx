"use client";
import { useEffect, useState } from "react";
import type { WindowKey } from "@/lib/audit/score";
import type { AuditedTrader } from "@/lib/data/types";
import { plainVerdict } from "@/lib/audit/verdict";

/**
 * Share a trader's Audit Card. The link is the receipt itself: X and Telegram show the card image
 * (opengraph-image.tsx) when the link is posted. Nothing is posted automatically.
 */
/** A safe file name from a handle or name: letters, digits and dashes only. */
const fileSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "trader";

export function ShareBar({ trader, window, sample }: { trader: AuditedTrader; window: WindowKey; sample: boolean }) {
  const id = trader.identity.traderId;
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState(false);
  useEffect(() => setOrigin(globalThis.location?.origin ?? ""), []);

  const url = `${origin}/trader/${id}`;
  // The card shows the 30D audit, so the text quotes numbers only when the receipt is on 30D too.
  const text =
    window === "30D"
      ? `${trader.identity.name}: ${trader.audit.band.toUpperCase()} ${trader.audit.score.toFixed(1)}/100 on Centaur Audit. ${plainVerdict(trader.audit, trader.input)}`
      : `Audit receipt for ${trader.identity.name} on Centaur Audit. Do not copy the headline, audit the trader.`;
  const full = `${sample ? "Sample data. " : ""}${text}`;

  const xHref = `https://x.com/intent/post?text=${encodeURIComponent(full)}&url=${encodeURIComponent(url)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(full)}`;

  return (
    <section aria-labelledby="share-h" style={{ margin: ".8rem 0" }}>
      <div className="share">
        <span className="label" id="share-h">
          Share this Audit Card
        </span>
        <a className="btn primary" href={xHref} target="_blank" rel="noopener noreferrer">
          Share on X
        </a>
        <a className="btn" href={tgHref} target="_blank" rel="noopener noreferrer">
          Share on Telegram
        </a>
        <button
          className="btn"
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
        <a className="btn" href={`/trader/${id}/opengraph-image`} download={`${fileSlug(trader.identity.handle ?? trader.identity.name)}-audit-card.png`}>
          Download PNG
        </a>
        <button className="btn" type="button" aria-expanded={preview} onClick={() => setPreview((p) => !p)}>
          {preview ? "Hide card" : "Preview card"}
        </button>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        The card shows the 30D audit and appears when the link is posted on X or Telegram, or download it as a PNG. Nothing is posted for you.
      </p>
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="share-preview" src={`/trader/${id}/opengraph-image`} alt={`Audit Card for ${trader.identity.name}`} width={1200} height={630} />
      )}
    </section>
  );
}
