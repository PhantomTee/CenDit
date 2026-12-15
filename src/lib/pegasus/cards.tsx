import "server-only";
/**
 * Pegasus share cards: 1200 x 630 PNGs for link previews and for download.
 * Every number on a card is a Centaur field or a Pegasus computation from the matching screen,
 * and sample data is labelled on the image.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { dataMode } from "@/lib/centaur/client";
import { parseHoldings } from "./calc";
import { getPortfolio, getRecap, getWrapped } from "./service";

export const CARD_SIZE = { width: 1200, height: 630 };

const C = {
  ink: "#111214",
  slab: "#191a1d",
  well: "#202227",
  rule: "#2a2c31",
  text: "#ecedef",
  quiet: "#92969e",
  signal: "#5b9bff",
  long: "#2bd48b",
  short: "#ff5a5f",
  caution: "#f2c46d",
};
const SANS = "Geist";
const MONO = "JetBrains Mono";
const URL_TEXT = "pegasustrades.vercel.app";

type CardFont = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700 | 800; style: "normal" };
const FONT_FILES: [string, string, CardFont["weight"]][] = [
  [SANS, "geist-latin-400-normal.woff", 400],
  [SANS, "geist-latin-600-normal.woff", 600],
  [SANS, "geist-latin-700-normal.woff", 700],
  [SANS, "geist-latin-800-normal.woff", 800],
  [MONO, "jetbrains-mono-latin-500-normal.woff", 500],
  [MONO, "jetbrains-mono-latin-700-normal.woff", 700],
];
let fontsLoad: Promise<CardFont[]> | null = null;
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

function Mark({ size = 32 }: { size?: number }) {
  // The site mark, three slanted bars, drawn with skewed boxes because satori has no SVG paths in flex layout.
  const u = size / 20;
  const bar = (left: number, top: number, h: number, bg: string, o = 1) => (
    <div style={{ display: "flex", position: "absolute", left: left * u, top: top * u, width: 3.6 * u, height: h * u, background: bg, opacity: o, transform: "skewX(-18deg)", borderRadius: 0.6 * u }} />
  );
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size }}>
      {bar(3, 6, 12, C.signal)}
      {bar(9, 2, 16, C.signal, 0.75)}
      {bar(15, 9, 9, C.long)}
    </div>
  );
}

function Frame({ kind, footer, children }: { kind: string; footer: string; children: React.ReactNode }) {
  const sample = dataMode() === "sample";
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.ink, color: C.text, padding: "40px 56px 34px", fontFamily: SANS }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <Mark />
        <div style={{ display: "flex", fontSize: 26, fontWeight: 700, marginLeft: 14, letterSpacing: -0.4 }}>Pegasus</div>
        <div style={{ display: "flex", fontSize: 22, color: C.quiet, marginLeft: 14 }}>{kind}</div>
        <div style={{ display: "flex", marginLeft: "auto", alignItems: "center" }}>
          {sample ? (
            <div style={{ display: "flex", fontSize: 20, fontWeight: 700, color: "#ffe08a", background: "#3a2e05", border: "2px solid #6b5410", borderRadius: 999, padding: "5px 16px" }}>Sample data, not live</div>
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
        <div style={{ display: "flex", fontSize: 17, color: C.quiet, maxWidth: 820, lineHeight: 1.4 }}>{footer}</div>
        <div style={{ display: "flex", marginLeft: "auto", fontFamily: MONO, fontSize: 22, fontWeight: 700 }}>{URL_TEXT}</div>
      </div>
    </div>
  );
}

const pct = (v: number | null, signed = false) => (v === null ? "n/a" : `${signed && v > 0 ? "+" : ""}${v.toFixed(signed ? 1 : 0)}%`);
const tone = (v: number | null) => (v === null ? C.quiet : v > 0 ? C.long : v < 0 ? C.short : C.text);

function Stat({ k, v, color = C.text }: { k: string; v: string; color?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, background: C.slab, border: `1px solid ${C.rule}`, borderRadius: 14, padding: "18px 22px" }}>
      <div style={{ display: "flex", fontSize: 20, color: C.quiet }}>{k}</div>
      <div style={{ display: "flex", fontFamily: MONO, fontSize: 46, fontWeight: 700, color, marginTop: 6, letterSpacing: -1.5 }}>{v}</div>
    </div>
  );
}

function Oops({ message }: { message: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 110 }}>
      <div style={{ display: "flex", fontSize: 56, fontWeight: 700, letterSpacing: -1.5 }}>Card unavailable</div>
      <div style={{ display: "flex", fontSize: 28, color: C.quiet, marginTop: 16 }}>{message}</div>
    </div>
  );
}

async function render(node: React.ReactElement, download: string | null) {
  const res = new ImageResponse(node, { ...CARD_SIZE, fonts: await cardFonts() });
  res.headers.set("cache-control", "public, max-age=300, s-maxage=900");
  if (download) res.headers.set("content-disposition", `inline; filename="${download}"`);
  return res;
}

const errText = (e: unknown) => (e instanceof Error ? e.message : "Centaur could not be reached.");

export async function wrappedCard(rawId: string) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return render(<Frame kind="Wrapped" footer="Calls are Centaur data. The persona is a Pegasus rule. Not financial advice."><Oops message="That is not a trader id." /></Frame>, null);
  try {
    const { data } = await getWrapped(id);
    const f = data.facts;
    return render(
      <Frame kind={`Wrapped ${data.year}`} footer={`Pegasus rule: ${f.persona.rule}. Calls from Centaur, scored at 30D (7D if not ready). Not a full trading record, not advice.`}>
        <div style={{ display: "flex", flexDirection: "column", marginTop: 34 }}>
          <div style={{ display: "flex", fontSize: 30, color: C.quiet }}>{data.trader.name}{data.trader.handle ? `  @${data.trader.handle}` : ""}</div>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, letterSpacing: -3.5, color: C.signal, lineHeight: 1.05, marginTop: 6 }}>{f.persona.name}</div>
        </div>
        <div style={{ display: "flex", gap: 16, marginTop: 30 }}>
          <Stat k="Calls this year" v={String(f.calls)} />
          <Stat k="Won" v={pct(f.winRatePct)} />
          <Stat k="Best call" v={f.best ? `${pct(f.best.ret, true)}` : "n/a"} color={tone(f.best?.ret ?? null)} />
          <Stat k="Favourite" v={f.favourite?.symbol ?? "n/a"} />
        </div>
      </Frame>,
      `pegasus-wrapped-${id}.png`,
    );
  } catch (e) {
    return render(<Frame kind="Wrapped" footer="Calls are Centaur data. Not financial advice."><Oops message={errText(e)} /></Frame>, null);
  }
}

const STANCE: Record<string, { word: string; color: string }> = {
  agree: { word: "with you", color: C.long },
  against: { word: "against you", color: C.short },
  split: { word: "split", color: C.caution },
  quiet: { word: "nobody holds", color: C.quiet },
};

export async function portfolioCard(raw: string) {
  const refs = parseHoldings(raw);
  const footer = "Traders counted from Centaur open positions. 'With you' means at least twice as many long as short. A Pegasus rule, not advice.";
  if (!refs.length) return render(<Frame kind="Portfolio Check" footer={footer}><Oops message="Add some tickers to check." /></Frame>, null);
  try {
    const { data } = await getPortfolio(refs);
    const rows = data.holdings.slice(0, 6);
    return render(
      <Frame kind="Portfolio Check" footer={footer}>
        <div style={{ display: "flex", fontSize: 38, fontWeight: 700, letterSpacing: -1, marginTop: 30, lineHeight: 1.2 }}>{data.summary}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: 34 }}>
          {rows.map((h) => {
            const t = h.longTraders + h.shortTraders;
            const lp = t ? (h.longTraders / t) * 100 : 0;
            return (
              <div key={h.asset.id} style={{ display: "flex", alignItems: "center", gap: 22 }}>
                <div style={{ display: "flex", width: 140, fontFamily: MONO, fontSize: 36, fontWeight: 700 }}>{h.asset.symbol}</div>
                <div style={{ display: "flex", flex: 1, height: 22, borderRadius: 11, overflow: "hidden", background: C.well }}>
                  {t > 0 && <div style={{ display: "flex", width: `${lp}%`, background: C.long }} />}
                  {t > 0 && <div style={{ display: "flex", width: `${100 - lp}%`, background: C.short }} />}
                </div>
                <div style={{ display: "flex", width: 150, fontFamily: MONO, fontSize: 22, color: C.quiet }}>{`${h.longTraders} L  ${h.shortTraders} S`}</div>
                <div style={{ display: "flex", width: 190, fontSize: 24, fontWeight: 700, color: STANCE[h.stance].color }}>{STANCE[h.stance].word}</div>
              </div>
            );
          })}
        </div>
      </Frame>,
      "pegasus-portfolio.png",
    );
  } catch (e) {
    return render(<Frame kind="Portfolio Check" footer={footer}><Oops message={errText(e)} /></Frame>, null);
  }
}

export async function recapCard() {
  const footer = "Trades from the Centaur feed over the last 24 hours. Counts are distinct traders per asset. Not advice.";
  try {
    const { data } = await getRecap();
    const rows = data.piledInto.slice(0, 4);
    return render(
      <Frame kind="Daily Recap" footer={footer}>
        <div style={{ display: "flex", gap: 16, marginTop: 30 }}>
          <Stat k="Trades in 24h" v={String(data.events)} />
          <Stat k="Traders" v={String(data.traders)} />
          <Stat k="New longs" v={pct(data.longShare)} color={C.long} />
        </div>
        <div style={{ display: "flex", fontSize: 22, color: C.quiet, marginTop: 26 }}>Most opened</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
          {rows.map((a) => {
            const t = a.openLong + a.openShort;
            return (
              <div key={a.assetId} style={{ display: "flex", alignItems: "center", gap: 22 }}>
                <div style={{ display: "flex", width: 130, fontFamily: MONO, fontSize: 28, fontWeight: 700 }}>{a.symbol}</div>
                <div style={{ display: "flex", flex: 1, height: 14, borderRadius: 7, overflow: "hidden", background: C.well }}>
                  {t > 0 && <div style={{ display: "flex", width: `${(a.openLong / t) * 100}%`, background: C.long }} />}
                  {t > 0 && <div style={{ display: "flex", width: `${(a.openShort / t) * 100}%`, background: C.short }} />}
                </div>
                <div style={{ display: "flex", width: 240, fontFamily: MONO, fontSize: 22, color: C.quiet }}>{`${a.openLong} long, ${a.openShort} short`}</div>
              </div>
            );
          })}
        </div>
      </Frame>,
      "pegasus-recap.png",
    );
  } catch (e) {
    return render(<Frame kind="Daily Recap" footer={footer}><Oops message={errText(e)} /></Frame>, null);
  }
}
