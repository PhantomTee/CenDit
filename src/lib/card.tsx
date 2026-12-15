import "server-only";
/**
 * The shareable cards, drawn as 1200 x 630 PNGs for link previews on X and Telegram and for download.
 * Every number on them is a Centaur field or a Centaur Audit computation, and sample data is labelled on the image.
 *
 * Two cards share one frame:
 * - the Audit Card: the score on its 0 to 100 scale, the verdict, and the drop from rank by return to rank by trust;
 * - the split card: an asset's two camps, long and short, with traders who pass the audit drawn solid.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BAND_CAUTION_MIN, BAND_PASS_MIN, type Band } from "@/lib/audit/score";
import { dataMode } from "@/lib/centaur/client";
import { getAuditCard, getPositionMap } from "@/lib/data/service";
import type { AuditCardData, MapAsset } from "@/lib/data/types";
import { findAsset, splitHeadline } from "@/lib/positionMap";

export const CARD_SIZE = { width: 1200, height: 630 };
export const CARD_ALT = "Centaur Audit card: this trader's Audit Score, band, verdict and rank by return against rank by trust, built on Centaur data.";

/** The site's dark tokens. Green and red only ever mean long, rising or Pass, and short, falling or Fail. */
const C = {
  ink: "#111214",
  slab: "#191a1d",
  rule: "#2a2c31",
  ruleStrong: "#3a3d44",
  text: "#ecedef",
  quiet: "#92969e",
  faint: "#5d6169",
  signal: "#5b9bff",
  long: "#2bd48b",
  short: "#ff5a5f",
};
const BAND: Record<Band, { color: string; word: string; tint: string }> = {
  Pass: { color: "#8fd9b6", word: "Pass", tint: "rgba(143, 217, 182, .16)" },
  Caution: { color: "#f2c46d", word: "Caution", tint: "rgba(242, 196, 109, .16)" },
  Fail: { color: "#f59aa6", word: "Fail", tint: "rgba(245, 154, 166, .16)" },
};
const SANS = "Geist";
const MONO = "JetBrains Mono";
const URL_TEXT = "pegasustrades.vercel.app";

/* ------------------------------ Fonts ------------------------------ */

type CardFont = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800; style: "normal" };
const FONT_FILES: [string, string, CardFont["weight"]][] = [
  [SANS, "geist-latin-400-normal.woff", 400],
  [SANS, "geist-latin-500-normal.woff", 500],
  [SANS, "geist-latin-600-normal.woff", 600],
  [SANS, "geist-latin-700-normal.woff", 700],
  [SANS, "geist-latin-800-normal.woff", 800],
  [MONO, "jetbrains-mono-latin-500-normal.woff", 500],
  [MONO, "jetbrains-mono-latin-700-normal.woff", 700],
];
let fontsLoad: Promise<CardFont[]> | null = null;

/** Geist and JetBrains Mono (both SIL OFL), read once per server instance. Falls back to the default font if the files are missing. */
function cardFonts(): Promise<CardFont[]> {
  fontsLoad ??= Promise.all(
    FONT_FILES.map(async ([name, file, weight]) => {
      const buf = await readFile(join(process.cwd(), "src", "lib", "card-fonts", file));
      return { name, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, weight, style: "normal" as const };
    }),
  ).catch(() => {
    fontsLoad = null;
    return [];
  });
  return fontsLoad;
}

/* ------------------------------ Shared frame ------------------------------ */

/** The brand mark: the headline bar and the shorter audited bar beside it. */
function Mark({ size = 30 }: { size?: number }) {
  const u = size / 20;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size }}>
      <div style={{ display: "flex", position: "absolute", left: 2 * u, top: 2 * u, width: 6 * u, height: 16 * u, borderRadius: 1.5 * u, background: C.signal }} />
      <div style={{ display: "flex", position: "absolute", left: 12 * u, top: 9 * u, width: 6 * u, height: 9 * u, borderRadius: 1.5 * u, background: "#8fd9b6" }} />
    </div>
  );
}

function Frame({ sample, kind, footer, children }: { sample: boolean; kind: string; footer: string; children: React.ReactNode }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.ink, color: C.text, padding: "40px 56px 34px", fontFamily: SANS }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Mark />
        <div style={{ display: "flex", fontSize: 24, fontWeight: 700, marginLeft: 14, letterSpacing: -0.4 }}>Centaur Audit</div>
        <div style={{ display: "flex", fontSize: 22, color: C.quiet, marginLeft: 14 }}>{kind}</div>
        <div style={{ display: "flex", marginLeft: "auto", alignItems: "center" }}>
          {sample ? (
            <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: "#ffe08a", background: "#3a2e05", border: "2px solid #6b5410", borderRadius: 999, padding: "5px 16px" }}>
              Sample data, not live
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", fontSize: 20, color: C.quiet }}>
              <div style={{ display: "flex", width: 10, height: 10, borderRadius: 5, background: C.long, marginRight: 10 }} />
              Live Centaur data
            </div>
          )}
        </div>
      </div>
      {children}
      <div style={{ display: "flex", alignItems: "flex-end", marginTop: "auto", paddingTop: 16, borderTop: `1px solid ${C.rule}` }}>
        <div style={{ display: "flex", fontSize: 17, color: C.quiet, maxWidth: 730, lineHeight: 1.4 }}>{footer}</div>
        <div style={{ display: "flex", marginLeft: "auto", fontFamily: MONO, fontSize: 22, fontWeight: 700, color: C.text }}>{URL_TEXT}</div>
      </div>
    </div>
  );
}

function Unavailable({ title, message, next }: { title: string; message: string; next: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 90 }}>
      <div style={{ display: "flex", fontSize: 60, fontWeight: 700, letterSpacing: -1.5 }}>{title}</div>
      <div style={{ display: "flex", fontSize: 30, color: C.quiet, marginTop: 18 }}>{message}</div>
      <div style={{ display: "flex", fontSize: 30, marginTop: 34 }}>{next}</div>
    </div>
  );
}

async function png(node: React.ReactElement, cacheable: boolean, maxAge: string): Promise<ImageResponse> {
  const fonts = await cardFonts();
  return new ImageResponse(node, {
    ...CARD_SIZE,
    ...(fonts.length ? { fonts } : {}),
    headers: { "cache-control": cacheable ? maxAge : "public, max-age=60, s-maxage=60" },
  });
}

/* ------------------------------ Audit Card ------------------------------ */

/** Band marker: the shape differs as well as the colour (circle, diamond, square), as on the site's badges. */
function BandMark({ band }: { band: Band }) {
  const color = BAND[band].color;
  if (band === "Pass") return <div style={{ display: "flex", width: 16, height: 16, borderRadius: 8, background: color }} />;
  if (band === "Caution") return <div style={{ display: "flex", width: 14, height: 14, background: color, transform: "rotate(45deg)" }} />;
  return <div style={{ display: "flex", width: 15, height: 15, background: color }} />;
}

/** The score on its 0 to 100 scale, with the band lines at 45 and 70. */
function ScoreScale({ score, band }: { score: number; band: Band }) {
  const W = 560;
  const x = (v: number) => (Math.max(0, Math.min(100, v)) / 100) * W;
  const zone = (from: number, to: number, b: Band) => (
    <div style={{ display: "flex", position: "absolute", left: x(from), top: 0, width: x(to) - x(from) - 3, height: 8, borderRadius: 4, background: BAND[b].tint }} />
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", width: W, marginTop: 18 }}>
      <div style={{ display: "flex", position: "relative", width: W, height: 8 }}>
        {zone(0, BAND_CAUTION_MIN, "Fail")}
        {zone(BAND_CAUTION_MIN, BAND_PASS_MIN, "Caution")}
        {zone(BAND_PASS_MIN, 100.6, "Pass")}
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: x(score), height: 8, borderRadius: 4, background: BAND[band].color }} />
        <div style={{ display: "flex", position: "absolute", left: x(score) - 2, top: -7, width: 4, height: 22, borderRadius: 2, background: C.text }} />
      </div>
      <div style={{ display: "flex", position: "relative", width: W, height: 20, marginTop: 9, fontFamily: MONO, fontSize: 15, color: C.faint }}>
        <div style={{ display: "flex", position: "absolute", left: 0 }}>0</div>
        <div style={{ display: "flex", position: "absolute", left: x(BAND_CAUTION_MIN) - 9 }}>{`${BAND_CAUTION_MIN}`}</div>
        <div style={{ display: "flex", position: "absolute", left: x(BAND_PASS_MIN) - 9 }}>{`${BAND_PASS_MIN}`}</div>
        <div style={{ display: "flex", position: "absolute", right: 0 }}>100</div>
      </div>
    </div>
  );
}

/** The drop: a slope from rank by return to rank by trust, red when the trader falls and green when they rise. */
function Drop({ from, to, of }: { from: number; to: number; of: number }) {
  const W = 360;
  const H = 300;
  const railL = 92;
  const railR = W - 92;
  const top = 46;
  const span = H - top - 20;
  const y = (r: number) => top + ((Math.min(r, of) - 1) / Math.max(1, of - 1)) * span;
  const moved = to - from;
  const colour = moved > 0 ? C.short : moved < 0 ? C.long : C.quiet;
  const ticks = Array.from({ length: of }, (_, i) => i + 1);
  return (
    <div style={{ display: "flex", flexDirection: "column", width: W }}>
      <div style={{ display: "flex", position: "relative", width: W, height: H }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
          <line x1={railL} y1={top} x2={railL} y2={top + span} stroke={C.ruleStrong} strokeWidth={2} />
          <line x1={railR} y1={top} x2={railR} y2={top + span} stroke={C.ruleStrong} strokeWidth={2} />
          {ticks.map((r) => (
            <circle key={`l${r}`} cx={railL} cy={y(r)} r={1.8} fill={C.faint} />
          ))}
          {ticks.map((r) => (
            <circle key={`r${r}`} cx={railR} cy={y(r)} r={1.8} fill={C.faint} />
          ))}
          <line x1={railL} y1={y(from)} x2={railR} y2={y(to)} stroke={colour} strokeWidth={5} strokeLinecap="round" />
          <circle cx={railL} cy={y(from)} r={8} fill={C.text} />
          <circle cx={railR} cy={y(to)} r={8} fill={colour} />
        </svg>
        <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: railL * 2, justifyContent: "center", fontSize: 18, color: C.quiet }}>By return</div>
        <div style={{ display: "flex", position: "absolute", left: railR - railL, top: 0, width: railL * 2, justifyContent: "center", fontSize: 18, color: C.quiet }}>By trust</div>
        <div style={{ display: "flex", position: "absolute", left: 0, top: y(from) - 19, width: railL - 16, justifyContent: "flex-end", fontFamily: MONO, fontSize: 30, fontWeight: 700 }}>{`#${from}`}</div>
        <div style={{ display: "flex", position: "absolute", left: railR + 16, top: y(to) - 19, fontFamily: MONO, fontSize: 30, fontWeight: 700, color: colour }}>{`#${to}`}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", fontFamily: MONO, fontSize: 20, color: colour, marginTop: 4 }}>
        {moved === 0 ? "Same place by trust" : `${Math.abs(moved)} places ${moved > 0 ? "down" : "up"} of ${of}`}
      </div>
    </div>
  );
}

function cardBody(d: AuditCardData) {
  const band = BAND[d.band];
  const ranked = d.headlineRank !== null && d.auditedRank !== null;
  const who = [d.handle ? `@${d.handle}` : null, d.platform ? (d.platform === "TELEGRAM" ? "on Telegram" : "on X") : null].filter(Boolean).join(" ");
  return (
    <div style={{ display: "flex", flex: 1, marginTop: 26 }}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, paddingRight: 36 }}>
        <div style={{ display: "flex", fontSize: 58, fontWeight: 700, letterSpacing: -1.6, lineHeight: 1.05, maxWidth: 700, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{d.name}</div>
        <div style={{ display: "flex", fontSize: 22, color: C.quiet, marginTop: 8 }}>{`${who ? `${who}, ` : ""}${d.window} audit`}</div>

        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 22 }}>
          <div style={{ display: "flex", fontFamily: MONO, fontSize: 96, fontWeight: 700, lineHeight: 0.9, color: band.color, letterSpacing: -3 }}>{d.score.toFixed(1)}</div>
          <div style={{ display: "flex", fontFamily: MONO, fontSize: 26, color: C.quiet, marginLeft: 10, marginBottom: 4 }}>/100</div>
          <div style={{ display: "flex", alignItems: "center", marginLeft: 26, marginBottom: 6, padding: "8px 18px 8px 16px", borderRadius: 999, border: `2px solid ${band.color}`, background: band.tint }}>
            <BandMark band={d.band} />
            <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: band.color, marginLeft: 12 }}>{band.word}</div>
          </div>
        </div>
        <ScoreScale score={d.score} band={d.band} />

        <div style={{ display: "flex", fontSize: 29, fontWeight: 600, lineHeight: 1.25, marginTop: 12, maxWidth: 700, letterSpacing: -0.4 }}>{d.plain}</div>
        {d.reasons.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", marginTop: 12, maxWidth: 700 }}>
            {d.reasons.slice(0, 2).map((r) => (
              <div key={r} style={{ display: "flex", alignItems: "center", fontSize: 18, color: C.quiet, marginRight: 22 }}>
                <div style={{ display: "flex", width: 8, height: 8, borderRadius: 2, background: C.short, marginRight: 9 }} />
                {r.length > 58 ? `${r.slice(0, 56)}...` : r}
              </div>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", width: 400, paddingLeft: 36, borderLeft: `1px solid ${C.rule}`, justifyContent: "center" }}>
        {ranked ? (
          <Drop from={d.headlineRank!} to={d.auditedRank!} of={d.rankedCount ?? 50} />
        ) : (
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 20, color: C.quiet }}>{`Scored calls, ${d.window}`}</div>
            <div style={{ display: "flex", fontFamily: MONO, fontSize: 84, fontWeight: 700, marginTop: 6 }}>{`${d.scored ?? 0}`}</div>
            <div style={{ display: "flex", fontSize: 20, color: C.quiet, marginTop: 10, lineHeight: 1.35 }}>Not in this window&apos;s top 50 by return, so it has no rank by trust.</div>
          </div>
        )}
      </div>
    </div>
  );
}

function coverageLine(d: AuditCardData) {
  const cov = typeof d.coverageRatio === "number" ? ` (${Math.round(d.coverageRatio * 100)}%)` : "";
  return d.sampled !== null && d.scored !== null ? `${d.scored} of ${d.sampled} calls scored${cov} in ${d.window}.` : `${d.scored ?? 0} calls scored in ${d.window}.`;
}

/** Renders the card for one trader. Never throws: a failed read becomes a plain "open the link" card. */
export async function renderAuditCard(rawId: string): Promise<ImageResponse> {
  const sample = dataMode() === "sample";
  const traderId = Number(rawId);
  let body: React.ReactNode;
  let footer = "Public calls tracked by Centaur only. Audit Score is a Centaur Audit computation. Not financial advice.";
  let cacheable = false;
  if (!Number.isInteger(traderId) || traderId <= 0) {
    body = <Unavailable title="Audit receipt" message="This trader link is not valid." next="Open the link to see the full audit." />;
  } else {
    try {
      const { data } = await getAuditCard(traderId, "30D");
      body = cardBody(data);
      footer = `${coverageLine(data)} Public calls tracked by Centaur only. Audit Score and rank by trust are Centaur Audit computations. Not financial advice.`;
      cacheable = true;
    } catch {
      body = <Unavailable title="Audit receipt" message="The audit could not be loaded for this preview." next="Open the link to see the full audit." />;
    }
  }
  return png(
    <Frame sample={sample} kind="Audit Card" footer={footer}>
      {body}
    </Frame>,
    cacheable,
    // Cached at the edge for as long as the stats behind it (60 minutes); failures retry soon.
    "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400",
  );
}

/* ------------------------------ Asset split card ------------------------------ */

export const SPLIT_ALT = "Centaur Audit position split: whether the top traders who pass the audit hold this asset on the same side as the rest, built on Centaur open positions.";
const SPLIT_FOOTER = "Open positions from Centaur now. Audit bands are Centaur Audit computations. Not a signal to trade, not financial advice.";

/** One trader as a dot: solid when they pass the audit, an outline when they are Caution or Fail. */
function Dot({ colour, solid }: { colour: string; solid: boolean }) {
  return <div style={{ display: "flex", width: 30, height: 30, borderRadius: 15, margin: 4, background: solid ? colour : "transparent", border: `3px solid ${colour}` }} />;
}

const CAMP_W = 360;

/** A camp row: long dots stack out to the left of the centre line, short dots to the right. */
function CampRow({ label, long, short, solid }: { label: string; long: number; short: number; solid: boolean }) {
  const MAX = 9;
  const dots = (n: number, colour: string) => Array.from({ length: Math.min(n, MAX) }, (_, i) => <Dot key={i} colour={colour} solid={solid} />);
  return (
    <div style={{ display: "flex", alignItems: "center", height: 62 }}>
      <div style={{ display: "flex", width: 230, fontSize: 24, color: C.quiet }}>{label}</div>
      <div style={{ display: "flex", width: 64, justifyContent: "flex-end", fontFamily: MONO, fontSize: 26, fontWeight: 700, color: long ? C.long : C.faint }}>{`${long}`}</div>
      <div style={{ display: "flex", width: CAMP_W, justifyContent: "flex-end", alignItems: "center", paddingRight: 14 }}>
        {long > MAX && <div style={{ display: "flex", fontFamily: MONO, fontSize: 20, color: C.quiet, marginRight: 6 }}>{`+${long - MAX}`}</div>}
        {dots(long, C.long)}
      </div>
      <div style={{ display: "flex", width: 2, height: 62, background: C.ruleStrong }} />
      <div style={{ display: "flex", width: CAMP_W, alignItems: "center", paddingLeft: 14 }}>
        {dots(short, C.short)}
        {short > MAX && <div style={{ display: "flex", fontFamily: MONO, fontSize: 20, color: C.quiet, marginLeft: 6 }}>{`+${short - MAX}`}</div>}
      </div>
      <div style={{ display: "flex", width: 40, fontFamily: MONO, fontSize: 26, fontWeight: 700, color: short ? C.short : C.faint }}>{`${short}`}</div>
    </div>
  );
}

function splitBody(a: MapAsset, traders: number) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 24 }}>
      <div style={{ display: "flex", alignItems: "baseline" }}>
        <div style={{ display: "flex", fontFamily: MONO, fontSize: 64, fontWeight: 700, letterSpacing: -2 }}>{a.symbol}</div>
        <div style={{ display: "flex", fontSize: 26, color: C.quiet, marginLeft: 18, maxWidth: 420, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{a.name}</div>
        <div style={{ display: "flex", marginLeft: "auto", fontSize: 22, color: C.quiet }}>{`${a.holders} of Centaur's top ${traders} traders hold it open`}</div>
      </div>
      <div style={{ display: "flex", fontSize: 40, fontWeight: 700, marginTop: 10, lineHeight: 1.18, letterSpacing: -0.8, maxWidth: 1060 }}>{splitHeadline(a)}</div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: 20 }}>
        <div style={{ display: "flex", alignItems: "center", height: 28 }}>
          <div style={{ display: "flex", width: 294 }} />
          <div style={{ display: "flex", width: CAMP_W, justifyContent: "flex-end", paddingRight: 14, fontSize: 22, fontWeight: 700, color: C.long }}>Long</div>
          <div style={{ display: "flex", width: 2 }} />
          <div style={{ display: "flex", width: CAMP_W, paddingLeft: 14, fontSize: 22, fontWeight: 700, color: C.short }}>Short</div>
        </div>
        <CampRow label="Pass the audit" long={a.passLong} short={a.passShort} solid />
        <CampRow label="Caution and Fail" long={a.restLong} short={a.restShort} solid={false} />
        <div style={{ display: "flex", fontSize: 17, color: C.quiet, marginTop: 8 }}>One dot per trader. Solid: passes the audit. Outline: Caution or Fail.</div>
      </div>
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
      body = <Unavailable title="Position map" message="No top trader holds this asset open right now." next="Open the link to see where the top traders sit now." />;
    }
  } catch {
    body = <Unavailable title="Position map" message="Open positions could not be loaded for this preview." next="Open the link to see where the top traders sit now." />;
  }
  return png(
    <Frame sample={sample} kind="Position split" footer={SPLIT_FOOTER}>
      {body}
    </Frame>,
    cacheable,
    // Open positions are cached for 15 minutes, so the card is too; failures retry soon.
    "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
  );
}
