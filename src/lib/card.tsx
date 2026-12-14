import "server-only";
/**
 * The shareable Audit Card, drawn as a 1200 x 630 image for link previews on X and Telegram.
 * Every number on it is a Centaur field or an Audit Score computation, and sample data is labelled on the image.
 */
import { ImageResponse } from "next/og";
import type { Band } from "@/lib/audit/score";
import { dataMode } from "@/lib/centaur/client";
import { getAuditCard, getPositionMap } from "@/lib/data/service";
import type { AuditCardData, MapAsset } from "@/lib/data/types";
import { findAsset, splitHeadline } from "@/lib/positionMap";

export const CARD_SIZE = { width: 1200, height: 630 };
export const CARD_ALT = "Centaur Audit card: this trader's Audit Score, band and the main reason, built on Centaur data.";

const C = { bg: "#0d1117", panel: "#151b23", line: "#2b3542", text: "#e8edf3", muted: "#a3b0bf", accent: "#7cc4ff" };
const BAND: Record<Band, { color: string; word: string }> = {
  Pass: { color: "#3fb950", word: "PASS" },
  Caution: { color: "#e3b341", word: "CAUTION" },
  Fail: { color: "#ff7b72", word: "FAIL" },
};

/** Band marker: the shape differs as well as the colour (circle, diamond, square), as on the site's badges. */
function BandMark({ band }: { band: Band }) {
  const color = BAND[band].color;
  const base = { width: 26, height: 26, background: color, display: "flex" } as const;
  if (band === "Pass") return <div style={{ ...base, borderRadius: 13 }} />;
  if (band === "Caution") return <div style={{ ...base, width: 22, height: 22, transform: "rotate(45deg)" }} />;
  return <div style={base} />;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginLeft: 40, flexShrink: 0 }}>
      <div style={{ fontSize: 22, color: C.muted, whiteSpace: "nowrap" }}>{label}</div>
      <div style={{ fontSize: 44, fontWeight: 700, color: C.text, whiteSpace: "nowrap" }}>{value}</div>
    </div>
  );
}

const AUDIT_FOOTER = "Public calls tracked by Centaur only. Audit Score is a Centaur Audit computation. Not financial advice.";

function Frame({ sample, children, footer = AUDIT_FOOTER }: { sample: boolean; children: React.ReactNode; footer?: string }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.bg, color: C.text, padding: "44px 56px", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", fontSize: 26, fontWeight: 700, color: C.accent, letterSpacing: 2 }}>CENTAUR AUDIT</div>
        {sample ? (
          <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: "#ffe08a", background: "#3a2e05", border: "2px solid #6b5410", borderRadius: 8, padding: "6px 14px" }}>
            SAMPLE DATA, NOT LIVE
          </div>
        ) : (
          <div style={{ display: "flex", fontSize: 22, color: C.muted }}>Live Centaur data</div>
        )}
      </div>
      {children}
      <div style={{ display: "flex", marginTop: "auto", fontSize: 20, color: C.muted }}>
        {footer}
      </div>
    </div>
  );
}

function cardBody(d: AuditCardData) {
  const band = BAND[d.band];
  const coverage =
    d.sampled !== null && d.scored !== null
      ? `${d.scored} of ${d.sampled} calls scored${typeof d.coverageRatio === "number" ? ` (${Math.round(d.coverageRatio * 100)}%)` : ""}`
      : `${d.scored ?? 0} calls scored`;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "baseline", marginTop: 26 }}>
        <div style={{ display: "flex", fontSize: 54, fontWeight: 700, maxWidth: 880, overflow: "hidden", whiteSpace: "nowrap" }}>{d.name}</div>
        <div style={{ display: "flex", fontSize: 26, color: C.muted, marginLeft: 18 }}>
          {d.handle ? `@${d.handle}` : ""}
          {d.platform ? `${d.handle ? " · " : ""}${d.platform === "TELEGRAM" ? "Telegram" : "X"}` : ""}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", marginTop: 18 }}>
        <div style={{ display: "flex", alignItems: "baseline" }}>
          <div style={{ fontSize: 128, fontWeight: 800, lineHeight: 1, color: band.color }}>{d.score.toFixed(1)}</div>
          <div style={{ fontSize: 34, color: C.muted, marginLeft: 8 }}>/100</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", marginLeft: 36, border: `4px solid ${band.color}`, borderRadius: 12, padding: "10px 22px" }}>
          <BandMark band={d.band} />
          <div style={{ fontSize: 46, fontWeight: 800, color: band.color, marginLeft: 16 }}>{band.word}</div>
        </div>
        <div style={{ display: "flex", marginLeft: "auto" }}>
          {d.headlineRank !== null && d.auditedRank !== null ? (
            <>
              <Stat label={`By return, ${d.window}`} value={`#${d.headlineRank}`} />
              <Stat label="By trust" value={`#${d.auditedRank}${d.rankedCount ? ` of ${d.rankedCount}` : ""}`} />
            </>
          ) : (
            <Stat label={`Scored calls ${d.window}`} value={`${d.scored ?? 0}`} />
          )}
        </div>
      </div>

      <div style={{ display: "flex", fontSize: 38, fontWeight: 600, marginTop: 30, lineHeight: 1.25 }}>{d.plain}</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 14, fontSize: 24, color: C.muted }}>
        {d.reasons.slice(0, 2).map((r) => (
          <div key={r} style={{ display: "flex" }}>
            {`· ${r}`}
          </div>
        ))}
        <div style={{ display: "flex" }}>{`· ${coverage} in ${d.window}`}</div>
      </div>
    </div>
  );
}

function unavailableBody(message: string) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 80 }}>
      <div style={{ display: "flex", fontSize: 56, fontWeight: 700 }}>Audit receipt</div>
      <div style={{ display: "flex", fontSize: 32, color: C.muted, marginTop: 20 }}>{message}</div>
      <div style={{ display: "flex", fontSize: 32, marginTop: 40 }}>Open the link to see the full audit.</div>
    </div>
  );
}

/** Renders the card for one trader. Never throws: a failed read becomes a plain "open the link" card. */
export async function renderAuditCard(rawId: string): Promise<ImageResponse> {
  const sample = dataMode() === "sample";
  const traderId = Number(rawId);
  let body: React.ReactNode;
  let cacheable = false;
  if (!Number.isInteger(traderId) || traderId <= 0) {
    body = unavailableBody("This trader link is not valid.");
  } else {
    try {
      const { data } = await getAuditCard(traderId, "30D");
      body = cardBody(data);
      cacheable = true;
    } catch {
      body = unavailableBody("The audit could not be loaded for this preview.");
    }
  }
  return new ImageResponse(<Frame sample={sample}>{body}</Frame>, {
    ...CARD_SIZE,
    headers: {
      // Cached at the edge for as long as the stats behind it (60 minutes); failures retry soon.
      "cache-control": cacheable ? "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" : "public, max-age=60, s-maxage=60",
    },
  });
}

/* ------------------------------ Asset split card ------------------------------ */

export const SPLIT_ALT = "Centaur Audit position split: whether the top traders who pass the audit hold this asset on the same side as the rest, built on Centaur open positions.";
const SPLIT_FOOTER = "Open positions from Centaur now. Audit bands are Centaur Audit computations. Not a signal to trade, not financial advice.";
const SIDE = { long: "#2bd48b", short: "#ff5a5f" };

function SplitBar({ label, long, short }: { label: string; long: number; short: number }) {
  const total = long + short;
  return (
    <div style={{ display: "flex", alignItems: "center", marginTop: 22 }}>
      <div style={{ display: "flex", width: 330, fontSize: 28, color: C.muted }}>{label}</div>
      <div style={{ display: "flex", flex: 1, height: 34, borderRadius: 6, overflow: "hidden", background: C.panel, border: `1px solid ${C.line}` }}>
        {total > 0 && <div style={{ display: "flex", width: `${(long / total) * 100}%`, background: SIDE.long }} />}
        {total > 0 && <div style={{ display: "flex", width: `${(short / total) * 100}%`, background: SIDE.short }} />}
      </div>
      <div style={{ display: "flex", width: 250, justifyContent: "flex-end", fontSize: 28, fontWeight: 700 }}>
        {total === 0 ? (
          <div style={{ display: "flex", color: C.muted, fontWeight: 400 }}>none</div>
        ) : (
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", color: SIDE.long }}>{`${long} long`}</div>
            <div style={{ display: "flex", color: SIDE.short, marginLeft: 18 }}>{`${short} short`}</div>
          </div>
        )}
      </div>
    </div>
  );
}

function splitBody(a: MapAsset, traders: number) {
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "baseline", marginTop: 24 }}>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 800 }}>{a.symbol}</div>
        <div style={{ display: "flex", fontSize: 30, color: C.muted, marginLeft: 20, maxWidth: 420, overflow: "hidden", whiteSpace: "nowrap" }}>{a.name}</div>
        <div style={{ display: "flex", marginLeft: "auto", fontSize: 24, color: C.muted }}>{`${a.holders} of the top ${traders} traders hold it open`}</div>
      </div>
      <div style={{ display: "flex", fontSize: 44, fontWeight: 700, marginTop: 18, lineHeight: 1.22 }}>{splitHeadline(a)}</div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 14 }}>
        <SplitBar label="Pass the audit" long={a.passLong} short={a.passShort} />
        <SplitBar label="Caution and Fail" long={a.restLong} short={a.restShort} />
      </div>
      {a.split && (
        <div style={{ display: "flex", marginTop: 26, fontSize: 24, fontWeight: 700, color: "#f2c46d" }}>
          The traders who pass the audit are on the other side from the rest.
        </div>
      )}
    </div>
  );
}

function splitUnavailable(message: string) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 80 }}>
      <div style={{ display: "flex", fontSize: 56, fontWeight: 700 }}>Position map</div>
      <div style={{ display: "flex", fontSize: 32, color: C.muted, marginTop: 20 }}>{message}</div>
      <div style={{ display: "flex", fontSize: 32, marginTop: 40 }}>Open the link to see where the top traders sit now.</div>
    </div>
  );
}

/** Renders the split card for one asset on the 30D map. Never throws: a failed read becomes a plain "open the link" card. */
export async function renderSplitCard(key: string): Promise<ImageResponse> {
  const sample = dataMode() === "sample";
  let body: React.ReactNode;
  let cacheable = false;
  try {
    const { data } = await getPositionMap("30D");
    const asset = findAsset(data.assets, key);
    if (asset) {
      body = splitBody(asset, data.traders.length);
      cacheable = true;
    } else {
      body = splitUnavailable("No top trader holds this asset open right now.");
    }
  } catch {
    body = splitUnavailable("Open positions could not be loaded for this preview.");
  }
  return new ImageResponse(
    <Frame sample={sample} footer={SPLIT_FOOTER}>
      {body}
    </Frame>,
    {
      ...CARD_SIZE,
      headers: {
        // Open positions are cached for 15 minutes, so the card is too; failures retry soon.
        "cache-control": cacheable ? "public, max-age=300, s-maxage=900, stale-while-revalidate=3600" : "public, max-age=60, s-maxage=60",
      },
    },
  );
}
