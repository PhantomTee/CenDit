import React from "react";
import { AbsoluteFill, Easing, Img, Sequence, Solid, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Video } from "@remotion/media";
import { TransitionSeries, linearTiming, springTiming, type TransitionPresentation, type TransitionTiming } from "@remotion/transitions";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { fade } from "@remotion/transitions/fade";
import { lightLeak } from "@remotion/effects/light-leak";
import { Circle, Highlight, Underline } from "@remotion/rough-notation";
import type { Film } from "../data";
import { pct, usd } from "../data";
import { Mark } from "../parts";
import { C, MONO, SANS, sec } from "../theme";
import { CLIP, SHOTS, type ShotName } from "../timeline";
import { Sound } from "../Sound";
import { WithOpening } from "../Opening";

/**
 * The cut made with Remotion's remotion-best-practices skill (remotion-dev/skills).
 * What the skill changed, rule by rule:
 * - Scenes sit in a TransitionSeries; each cut is a transition or a light-leak overlay, and
 *   every overlap is added back to the scene so each one still starts on its narration line.
 * - Motion is interpolate() with Easing.spring({damping: 200}) or a bezier, on the scale and
 *   translate properties; zooms use output "perceptual-scale".
 * - Footage plays through <Video> from @remotion/media.
 * - Key numbers get hand-drawn marks from @remotion/rough-notation, drawn on frame.
 * - Video-first type: a 1920 px frame gets headlines of 120 px and up and supporting text of
 *   60 px and up, kept 140 px from the sides and 120 px from the top and bottom.
 */

const T = 18; // transition length in frames
const SIDE = 140;
const spring = Easing.spring({ damping: 200 });
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const trim = (s: number) => Math.round(s * 60);

/** 0 to 1 on a damped spring, starting at frame `at`. */
function useIn(at: number, dur = 30) {
  const f = useCurrentFrame();
  return interpolate(f, [at, at + dur], [0, 1], { ...clamp, easing: spring });
}

/** A line that rises in from below a mask, word by word. */
function Rise({ text, at = 0, size = 120, weight = 700, color = C.text, stagger = 4, style }: { text: string; at?: number; size?: number; weight?: number; color?: string; stagger?: number; style?: React.CSSProperties }) {
  const f = useCurrentFrame();
  return (
    <div style={{ fontFamily: SANS, fontSize: size, fontWeight: weight, color, letterSpacing: "-0.035em", lineHeight: 1.04, display: "flex", flexWrap: "wrap", columnGap: size * 0.24, ...style }}>
      {text.split(" ").map((w, i) => (
        <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.14, marginBottom: -size * 0.14 }}>
          <span
            style={{
              display: "inline-block",
              translate: `0 ${interpolate(f, [at + i * stagger, at + i * stagger + 26], [105, 0], { ...clamp, easing: spring })}%`,
            }}
          >
            {w}
          </span>
        </span>
      ))}
    </div>
  );
}

/** A count on tabular figures. */
function Num({ to, at, dur = 45, digits = 0, prefix = "", suffix = "", style }: { to: number; at: number; dur?: number; digits?: number; prefix?: string; suffix?: string; style?: React.CSSProperties }) {
  const f = useCurrentFrame();
  const v = interpolate(f, [at, at + dur], [0, to], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  return <span style={{ fontFamily: MONO, fontVariantNumeric: "tabular-nums", ...style }}>{prefix + v.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) + suffix}</span>;
}

/** The tool name above each scene's headline. */
function Kicker({ children, at = 0 }: { children: React.ReactNode; at?: number }) {
  const p = useIn(at, 24);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: p, translate: `${(1 - p) * -40}px 0` }}>
      <Mark size={44} />
      <span style={{ fontFamily: SANS, fontSize: 40, fontWeight: 600, color: C.signal }}>{children}</span>
    </div>
  );
}

/**
 * Live footage in a panel that swings in on a spring and pushes in on the part that matters.
 * focus: [scale, x, y] in source pixels of the 1920 x 1080 capture, the point brought to the centre.
 */
function Footage({ src, from, rate = 1, focus, at = 0, pushAt = 40, width = 1100, x = 700 }: { src: string; from: number; rate?: number; focus?: [number, number, number]; at?: number; pushAt?: number; width?: number; x?: number }) {
  const f = useCurrentFrame();
  const h = (width * 9) / 16;
  const [s, fx, fy] = focus ?? [1, 960, 540];
  const k = width / 1920;
  const maxX = (width / 2) * (1 - 1 / s);
  const maxY = (h / 2) * (1 - 1 / s);
  const tx = Math.max(-maxX, Math.min(maxX, (960 - fx) * k));
  const ty = Math.max(-maxY, Math.min(maxY, (540 - fy) * k));
  return (
    <div style={{ position: "absolute", left: x, top: (1080 - h) / 2, width, height: h, perspective: 2400 }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 18,
          overflow: "hidden",
          border: `1px solid ${C.ruleStrong}`,
          background: C.slab,
          boxShadow: "0 40px 120px rgba(0,0,0,0.55)",
          opacity: interpolate(f, [at, at + 12], [0, 1], clamp),
          rotate: `0 1 0 ${interpolate(f, [at, at + 40], [-22, -6], { ...clamp, easing: spring })}deg`,
          scale: interpolate(f, [at, at + 40], [0.86, 1], { ...clamp, easing: spring, output: "perceptual-scale" }),
          translate: `${interpolate(f, [at, at + 40], [120, 0], { ...clamp, easing: spring })}px 0`,
        }}
      >
        <div
          style={{
            width: "100%",
            height: "100%",
            transformOrigin: "50% 50%",
            scale: interpolate(f, [pushAt, pushAt + 50], [1, s], { ...clamp, easing: spring, output: "perceptual-scale" }),
            translate: `${interpolate(f, [pushAt, pushAt + 50], [0, tx], { ...clamp, easing: spring })}px ${interpolate(f, [pushAt, pushAt + 50], [0, ty], { ...clamp, easing: spring })}px`,
          }}
        >
          <Video src={staticFile(src)} trimBefore={trim(from)} playbackRate={rate} muted style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
        </div>
      </div>
    </div>
  );
}

/** Left column for a tool scene: kicker, headline and a line of support. */
function Column({ children }: { children: React.ReactNode }) {
  return <div style={{ position: "absolute", left: SIDE, top: 0, bottom: 0, width: 520, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30 }}>{children}</div>;
}

function Body({ text, at }: { text: string; at: number }) {
  return <Rise text={text} at={at} size={44} weight={500} color={C.quiet} stagger={2} />;
}

/** Light leak over a cut, from @remotion/effects. */
function LeakOverlay({ seed = 0, hueShift = 0 }: { seed?: number; hueShift?: number }) {
  const f = useCurrentFrame();
  const { durationInFrames, width, height } = useVideoConfig();
  // Screen-blended at low strength, so the leak washes over the cut instead of covering it.
  return (
    <Solid
      width={width}
      height={height}
      style={{ mixBlendMode: "screen", opacity: 0.28 }}
      effects={[lightLeak({ seed, hueShift, progress: interpolate(f, [0, durationInFrames - 1], [0, 1], clamp) })]}
    />
  );
}

/* ------------------------------- scenes ------------------------------- */

function Hook() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink, justifyContent: "center", padding: `0 ${SIDE}px`, gap: 24 }}>
      <Rise text="You follow traders on" at={6} size={128} />
      <Rise text="X and Telegram." at={22} size={128} color={C.quiet} />
      <div style={{ height: 30 }} />
      <div style={{ fontFamily: SANS, fontSize: 92, fontWeight: 700, color: C.text, letterSpacing: "-0.03em", opacity: interpolate(f, [120, 136], [0, 1], clamp) }}>
        Do you know what they{" "}
        <Underline color={C.signal} strokeWidth={6} progress={interpolate(f, [175, 215], [0, 1], clamp)}>
          actually did?
        </Underline>
      </div>
    </AbsoluteFill>
  );
}

function Brand() {
  const f = useCurrentFrame();
  const bars: [number, number, number] = [
    interpolate(f, [10, 40], [0, 1], { ...clamp, easing: spring }),
    interpolate(f, [16, 46], [0, 1], { ...clamp, easing: spring }),
    interpolate(f, [22, 52], [0, 1], { ...clamp, easing: spring }),
  ];
  return (
    <AbsoluteFill style={{ background: C.ink, alignItems: "center", justifyContent: "center", gap: 40 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 44, scale: interpolate(f, [0, 300], [1, 1.06], { ...clamp, output: "perceptual-scale" }) }}>
        <Mark size={200} grow={bars} />
        <Rise text="Pegasus" at={30} size={210} stagger={0} />
      </div>
      <Rise text="Seven tools on Centaur's record of real trades." at={70} size={56} weight={500} color={C.quiet} stagger={3} />
    </AbsoluteFill>
  );
}

const TOOLS = ["Portfolio Check", "Copy Backtest", "Check a Post", "Trader Wrapped", "Follow or Fade", "Daily Recap", "Talk vs Trade"];

function Home() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Column>
        <Rise text="One place." at={6} size={110} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {TOOLS.map((t, i) => {
            const p = interpolate(f, [30 + i * 7, 56 + i * 7], [0, 1], { ...clamp, easing: spring });
            return (
              <div key={t} style={{ fontFamily: SANS, fontSize: 40, fontWeight: 600, color: C.text, opacity: p, translate: `${(1 - p) * -30}px 0`, display: "flex", gap: 16, alignItems: "baseline" }}>
                <span style={{ fontFamily: MONO, fontSize: 26, color: C.signal }}>{i + 1}</span>
                {t}
              </div>
            );
          })}
        </div>
      </Column>
      <Footage src={CLIP.home.src} from={CLIP.home.from} at={4} pushAt={400} />
    </AbsoluteFill>
  );
}

function Portfolio({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const btc = film.holdings[0];
  const max = Math.max(...film.holdings.map((h) => h.long + h.short));
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Sequence durationInFrames={sec(2.4)} layout="none">
        <Footage src={CLIP.portfolioTyping.src} from={CLIP.portfolioTyping.from} rate={1.7} pushAt={999} />
      </Sequence>
      <Sequence from={sec(2.4)} layout="none">
        <Footage src={CLIP.portfolio.src} from={CLIP.portfolio.from} at={-60} pushAt={10} focus={[1.45, 600, 470]} />
      </Sequence>
      <Column>
        <Kicker at={4}>Portfolio Check</Kicker>
        <div style={{ fontFamily: SANS, fontSize: 120, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1, color: C.text }}>
          <Num to={btc.long} at={40} style={{ color: C.long }} /> long
          <br />
          <Num to={btc.short} at={52} style={{ color: C.short }} /> short
        </div>
        <Body text={`Tracked traders holding ${btc.symbol} right now.`} at={70} />
        <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 10 }}>
          {film.holdings.map((h, i) => {
            const p = interpolate(f, [110 + i * 10, 160 + i * 10], [0, 1], { ...clamp, easing: spring });
            const w = 430 * ((h.long + h.short) / max);
            return (
              <div key={h.symbol} style={{ display: "flex", alignItems: "center", gap: 18, opacity: Math.min(1, p * 2) }}>
                <span style={{ fontFamily: MONO, fontSize: 28, color: C.text, width: 80 }}>{h.symbol}</span>
                <div style={{ display: "flex", width: w * p, height: 16, borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ flex: h.long, background: C.long }} />
                  <div style={{ flex: h.short, background: C.short }} />
                </div>
              </div>
            );
          })}
        </div>
      </Column>
    </AbsoluteFill>
  );
}

/** The two replay curves, drawn from the captured backtest. */
function Curves({ film, at }: { film: Film; at: number }) {
  const f = useCurrentFrame();
  const { pickedCurve: a, activeCurve: b } = film.backtest;
  const W = 880, H = 560;
  const lo = Math.min(0, ...a, ...b), hi = Math.max(0, ...a, ...b);
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const path = (pts: number[]) => pts.map((v, i) => `${i ? "L" : "M"}${((i / Math.max(1, pts.length - 1)) * W).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const draw = interpolate(f, [at, at + 110], [0, 1], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const len = 6000;
  return (
    <svg width={W + 260} height={H + 40} style={{ position: "absolute", left: 700, top: 250, overflow: "visible" }}>
      <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke={C.rule} strokeWidth={2} strokeDasharray="6 8" />
      <path d={path(b)} fill="none" stroke={C.quiet} strokeWidth={4} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
      <path d={path(a)} fill="none" stroke={C.long} strokeWidth={7} strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
      <g opacity={interpolate(f, [at + 100, at + 120], [0, 1], clamp)} fontFamily={MONO} fontSize={40} fontWeight={700}>
        <text x={W + 24} y={y(a[a.length - 1]) + 14} fill={C.long}>{usd(film.backtest.picked.pnl)}</text>
        <text x={W + 24} y={y(b[b.length - 1]) + 14} fill={C.short}>{usd(film.backtest.active.pnl)}</text>
      </g>
    </svg>
  );
}

function Backtest({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const b = film.backtest;
  const swap = sec(4.2);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Sequence durationInFrames={swap + 16} layout="none">
        <div style={{ opacity: interpolate(f, [swap, swap + 16], [1, 0], clamp) }}>
          <Footage src={CLIP.backtest.src} from={CLIP.backtest.from} pushAt={30} focus={[1.5, 620, 330]} />
        </div>
      </Sequence>
      <Sequence from={swap} layout="none">
        <Curves film={film} at={6} />
      </Sequence>
      <Column>
        <Kicker at={4}>Copy Backtest</Kicker>
        <Rise text={`Top ${b.top} by win rate`} at={20} size={64} weight={600} />
        <div style={{ fontFamily: SANS, fontSize: 150, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1, color: C.long }}>
          <Highlight color="rgba(43,212,139,0.18)" progress={interpolate(f, [80, 110], [0, 1], clamp)}>
            <Num to={b.picked.pnl} at={40} prefix="+$" />
          </Highlight>
        </div>
        <Body text={`over ${b.picked.calls} calls, $100 each.`} at={60} />
        <div style={{ opacity: interpolate(f, [swap + 60, swap + 80], [0, 1], clamp), fontFamily: SANS, fontSize: 52, fontWeight: 600, color: C.text, marginTop: 20, lineHeight: 1.15 }}>
          The 50 most active:
          <br />
          <Circle color={C.short} strokeWidth={4} progress={interpolate(f, [swap + 120, swap + 160], [0, 1], clamp)}>
            <span style={{ fontFamily: MONO, color: C.short }}>{usd(b.active.pnl)}</span>
          </Circle>
        </div>
      </Column>
    </AbsoluteFill>
  );
}

function Check({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const c = film.check;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Footage src={CLIP.check.src} from={CLIP.check.from} pushAt={70} focus={[1.35, 780, 560]} />
      <Column>
        <Kicker at={4}>Check a Post</Kicker>
        <div style={{ padding: "26px 30px", background: C.slab, borderLeft: `6px solid ${C.signal}`, borderRadius: 10, opacity: useIn(16, 24) }}>
          <div style={{ fontFamily: SANS, fontSize: 28, color: C.quiet, marginBottom: 10 }}>{c.trader} on {c.platform}</div>
          <div style={{ fontFamily: SANS, fontSize: 40, fontWeight: 600, color: C.text, lineHeight: 1.2 }}>
            {c.text.slice(0, Math.round(interpolate(f, [30, 80], [0, c.text.length], clamp)))}
          </div>
        </div>
        <div style={{ fontFamily: SANS, fontSize: 110, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1, color: C.text }}>
          <Num to={c.trades.length} at={90} dur={30} /> trades
        </div>
        <Body text="Centaur read from that one post." at={110} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {c.trades.map((t, i) => {
            const p = interpolate(f, [130 + i * 6, 160 + i * 6], [0, 1], { ...clamp, easing: spring });
            return (
              <span key={i} style={{ fontFamily: MONO, fontSize: 26, padding: "8px 14px", borderRadius: 8, border: `1px solid ${t.direction === "long" ? C.long : C.short}`, color: t.direction === "long" ? C.long : C.short, scale: interpolate(p, [0, 1], [0.6, 1]), opacity: p }}>
                {t.type === "open" ? "Open" : "Close"} {t.symbol}
              </span>
            );
          })}
        </div>
      </Column>
    </AbsoluteFill>
  );
}

function Wrapped({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const w = film.wrapped;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Footage src={CLIP.wrapped.src} from={CLIP.wrapped.from} pushAt={50} focus={[1.4, 700, 330]} />
      <Column>
        <Kicker at={4}>Trader Wrapped</Kicker>
        <Rise text={w.name} at={16} size={60} weight={600} color={C.quiet} />
        <div style={{ fontFamily: SANS, fontSize: 120, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1, color: C.signal }}>
          <Rise text={w.persona} at={30} size={120} color={C.signal} />
        </div>
        <div style={{ display: "flex", gap: 50, marginTop: 10 }}>
          <div>
            <div style={{ fontSize: 96, fontWeight: 700, color: C.text }}><Num to={w.calls} at={70} /></div>
            <div style={{ fontFamily: SANS, fontSize: 32, color: C.quiet }}>calls in {film.capturedAt.slice(0, 4)}</div>
          </div>
          <div>
            <div style={{ fontSize: 96, fontWeight: 700, color: C.long }}>
              <Underline color={C.long} strokeWidth={5} progress={interpolate(f, [130, 160], [0, 1], clamp)}>
                <Num to={Math.round(w.win)} at={82} suffix="%" />
              </Underline>
            </div>
            <div style={{ fontFamily: SANS, fontSize: 32, color: C.quiet }}>won</div>
          </div>
        </div>
        <Body text={`Best call: ${w.best.direction} ${w.best.symbol}, ${pct(w.best.ret)}.`} at={150} />
      </Column>
    </AbsoluteFill>
  );
}

function Play({ film }: { film: Film }) {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Column>
        <Kicker at={4}>Follow or Fade</Kicker>
        <Rise text="Ten real calls a day." at={16} size={92} />
        <Body text="The trader stays hidden. Guess if the call made money in a week." at={50} />
      </Column>
      <div style={{ position: "absolute", left: 760, top: 0, bottom: 0, display: "flex", alignItems: "center", gap: 36, perspective: 2000 }}>
        {film.play.map((c, i) => {
          const at = 40 + i * 70;
          const flip = interpolate(f, [at + 50, at + 80], [0, 180], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
          const p = interpolate(f, [at, at + 30], [0, 1], { ...clamp, easing: spring });
          const up = c.ret >= 0;
          // Centaur returns are position returns: above zero means the call made money.
          const won = up;
          const face: React.CSSProperties = { position: "absolute", inset: 0, backfaceVisibility: "hidden", borderRadius: 22, border: `1px solid ${C.ruleStrong}`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 };
          return (
            <div key={i} style={{ width: 320, height: 420, position: "relative", opacity: p, translate: `0 ${(1 - p) * 80}px`, transformStyle: "preserve-3d", rotate: `y ${flip}deg` }}>
              <div style={{ ...face, background: C.slab }}>
                <span style={{ fontFamily: SANS, fontSize: 34, color: c.direction === "long" ? C.long : C.short, fontWeight: 600 }}>{c.direction === "long" ? "Long" : "Short"}</span>
                <span style={{ fontFamily: MONO, fontSize: 84, fontWeight: 700, color: C.text }}>{c.symbol}</span>
                <span style={{ fontFamily: SANS, fontSize: 28, color: C.quiet }}>Follow or fade?</span>
              </div>
              <div style={{ ...face, background: C.slab, rotate: "y 180deg", borderColor: won ? C.long : C.short }}>
                <span style={{ fontFamily: SANS, fontSize: 30, color: C.quiet }}>7 days later</span>
                <span style={{ fontFamily: MONO, fontSize: 76, fontWeight: 700, color: up ? C.long : C.short }}>{pct(c.ret, 2)}</span>
                <span style={{ fontFamily: SANS, fontSize: 32, fontWeight: 600, color: won ? C.long : C.short }}>{won ? "Follow was right" : "Fade was right"}</span>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

function Recap({ film }: { film: Film }) {
  const r = film.recap;
  const stat = (to: number, label: string, at: number, suffix = "", color: string = C.text) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, opacity: 1 }}>
      <span style={{ fontSize: 170, fontWeight: 700, color, lineHeight: 1 }}><Num to={to} at={at} suffix={suffix} /></span>
      <Rise text={label} at={at + 10} size={40} weight={500} color={C.quiet} />
    </div>
  );
  return (
    <AbsoluteFill style={{ background: C.ink, padding: `150px ${SIDE}px`, justifyContent: "space-between" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <Kicker at={4}>Daily Recap</Kicker>
        <Rise text="The last 24 hours of tracked calls." at={14} size={84} />
      </div>
      <div style={{ display: "flex", gap: 140 }}>
        {stat(r.events, "trades", 40)}
        {stat(r.traders, "traders", 52)}
        {stat(Math.round(r.longShare), "of new positions long", 64, "%", C.long)}
      </div>
    </AbsoluteFill>
  );
}

function Talk({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const t = film.talk;
  const cols = 50;
  const rows = Math.ceil(t.views / cols);
  // Spread the followed-through views over the grid with a fixed stride, so it reads as a share, not a cluster.
  const lit = new Set<number>();
  for (let i = 0; i < t.followed; i++) lit.add(Math.floor((i * t.views) / t.followed + ((i * 7) % 11)) % t.views);
  const show = interpolate(f, [20, 110], [0, t.views], clamp);
  const light = interpolate(f, [120, 200], [0, 1], { ...clamp, easing: spring });
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Column>
        <Kicker at={4}>Talk vs Trade</Kicker>
        <div style={{ fontFamily: SANS, fontSize: 150, fontWeight: 700, letterSpacing: "-0.04em", lineHeight: 1, color: C.signal }}>
          <Num to={t.followed} at={120} dur={60} />
        </div>
        <Rise text={`of ${t.views.toLocaleString("en-US")} opinions became a trade within a week.`} at={60} size={52} weight={600} />
        <Body text="Same trader, same asset, same side." at={150} />
      </Column>
      <svg width={cols * 20} height={rows * 20} style={{ position: "absolute", left: 760, top: (1080 - rows * 20) / 2 }}>
        {Array.from({ length: t.views }, (_, i) => {
          const on = lit.has(i);
          return (
            <circle
              key={i}
              cx={(i % cols) * 20 + 10}
              cy={Math.floor(i / cols) * 20 + 10}
              r={on ? 3.5 + 3 * light : 3.5}
              fill={on && light > 0.05 ? C.signal : C.ruleStrong}
              opacity={i < show ? 1 : 0}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
}

function Cards() {
  const f = useCurrentFrame();
  const cards = ["card-wrapped.png", "card-portfolio.png", "card-recap.png"];
  return (
    <AbsoluteFill style={{ background: C.ink, alignItems: "center", justifyContent: "center", perspective: 2400 }}>
      <div style={{ position: "absolute", top: 120, left: SIDE }}>
        <Rise text="Every answer is a card." at={6} size={96} />
      </div>
      <div style={{ display: "flex", gap: 44, marginTop: 160 }}>
        {cards.map((c, i) => {
          const at = 18 + i * 10;
          return (
            <Img
              key={c}
              src={staticFile(`stills/${c}`)}
              style={{
                width: 520,
                borderRadius: 14,
                border: `1px solid ${C.ruleStrong}`,
                boxShadow: "0 40px 100px rgba(0,0,0,0.5)",
                opacity: interpolate(f, [at, at + 12], [0, 1], clamp),
                rotate: `x ${interpolate(f, [at, at + 40], [40, 0], { ...clamp, easing: spring })}deg`,
                translate: `0 ${interpolate(f, [at, at + 40], [200, 0], { ...clamp, easing: spring })}px`,
                scale: interpolate(f, [0, 300], [1, 1.04], { ...clamp, output: "perceptual-scale" }),
              }}
            />
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

function End({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const bars: [number, number, number] = [0, 6, 12].map((d) => interpolate(f, [10 + d, 40 + d], [0, 1], { ...clamp, easing: spring })) as [number, number, number];
  return (
    <AbsoluteFill style={{ background: C.ink, alignItems: "center", justifyContent: "center", gap: 36 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        <Mark size={160} grow={bars} />
        <Rise text="Pegasus" at={24} size={170} stagger={0} />
      </div>
      <Rise text="See what the traders you follow actually did." at={60} size={60} weight={600} stagger={3} />
      <div style={{ fontFamily: MONO, fontSize: 52, fontWeight: 700, color: C.signal, opacity: interpolate(f, [100, 120], [0, 1], clamp) }}>
        <Highlight color="rgba(91,155,255,0.18)" progress={interpolate(f, [120, 150], [0, 1], clamp)}>
          pegasustrades.vercel.app
        </Highlight>
      </div>
      <div style={{ position: "absolute", bottom: 120, fontFamily: SANS, fontSize: 32, color: C.quiet, opacity: interpolate(f, [140, 170], [0, 1], clamp) }}>
        Built on {film.live ? "live " : ""}Centaur data, captured {film.capturedAt.slice(0, 10)}. Not financial advice.
      </div>
    </AbsoluteFill>
  );
}

/* ------------------------------ assembly ------------------------------ */

type Cut = { kind: "transition"; presentation: TransitionPresentation<any>; timing: TransitionTiming } | { kind: "leak"; seed: number; hueShift: number };

/** How each shot hands over to the next one. */
const CUTS: Partial<Record<ShotName, Cut>> = {
  Hook: { kind: "leak", seed: 3, hueShift: 210 },
  Brand: { kind: "transition", presentation: wipe({ direction: "from-left" }), timing: linearTiming({ durationInFrames: T }) },
  Home: { kind: "transition", presentation: slide({ direction: "from-right" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Portfolio: { kind: "transition", presentation: slide({ direction: "from-right" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Backtest: { kind: "transition", presentation: slide({ direction: "from-bottom" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Check: { kind: "transition", presentation: slide({ direction: "from-right" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Wrapped: { kind: "transition", presentation: wipe({ direction: "from-right" }), timing: linearTiming({ durationInFrames: T }) },
  Play: { kind: "transition", presentation: slide({ direction: "from-bottom" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Recap: { kind: "transition", presentation: slide({ direction: "from-right" }), timing: springTiming({ config: { damping: 200 }, durationInFrames: T }) },
  Talk: { kind: "transition", presentation: fade(), timing: linearTiming({ durationInFrames: T }) },
  Cards: { kind: "leak", seed: 7, hueShift: 180 },
};

function scene(name: ShotName, film: Film) {
  switch (name) {
    case "Hook": return <Hook />;
    case "Brand": return <Brand />;
    case "Home": return <Home />;
    case "Portfolio": return <Portfolio film={film} />;
    case "Backtest": return <Backtest film={film} />;
    case "Check": return <Check film={film} />;
    case "Wrapped": return <Wrapped film={film} />;
    case "Play": return <Play film={film} />;
    case "Recap": return <Recap film={film} />;
    case "Talk": return <Talk film={film} />;
    case "Cards": return <Cards />;
    case "End": return <End film={film} />;
  }
}

export function Motion({ film }: { film: Film | null }) {
  if (!film) return <AbsoluteFill style={{ background: C.ink }} />;
  return (
    <WithOpening>
      <TransitionSeries>
        {SHOTS.flatMap((s) => {
          const cut = CUTS[s.name];
          // A transition overlaps two scenes, so the scene before it runs T frames longer and
          // every scene still starts on its line in the narration.
          const dur = sec(s.to - s.from) + (cut?.kind === "transition" ? T : 0);
          const out: React.ReactNode[] = [
            <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={dur}>
              {scene(s.name, film)}
            </TransitionSeries.Sequence>,
          ];
          if (cut?.kind === "transition") out.push(<TransitionSeries.Transition key={`${s.name}-cut`} presentation={cut.presentation} timing={cut.timing} />);
          if (cut?.kind === "leak")
            out.push(
              <TransitionSeries.Overlay key={`${s.name}-leak`} durationInFrames={30}>
                <LeakOverlay seed={cut.seed} hueShift={cut.hueShift} />
              </TransitionSeries.Overlay>,
            );
          return out;
        })}
      </TransitionSeries>
      <Sound />
    </WithOpening>
  );
}
