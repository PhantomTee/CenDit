import React from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, FPS, clamp, sec } from "./theme";
import { OPENING_SECONDS } from "./timeline";

/**
 * Both cuts open on the site's own loader (src/components/Intro.tsx and the .intro rules in
 * globals.css): the Pegasus gallops, flies off, and a sheet cut at the slant of the mark uncovers
 * the first shot. Same drawing, poses and curves as the site, but driven by the frame number,
 * because CSS animations do not render reliably in Remotion.
 */
const BEAT = 0.6 * FPS; // four strides before the film starts
const LEAVE = sec(2.1);
const FLY = sec(0.62);
const WIPE_AT = LEAVE + sec(0.1);
const WIPE = sec(0.78);
const SLANT = 18.43;
const WIDTH = 760;

const inOut = Easing.bezier(0.42, 0, 0.58, 1);
const flap = Easing.bezier(0.4, 0, 0.35, 1);

/** From a to b and back over one beat. `phase` shifts the cycle, as a negative delay does in CSS. */
function swing(f: number, a: number, b: number, phase = 0, ease = inOut) {
  const t = (f / BEAT + phase) % 1;
  return t < 0.5 ? a + (b - a) * ease(t * 2) : b + (a - b) * ease(t * 2 - 1);
}

function Leg({ kind, f, phase = 0 }: { kind: "hind" | "fore"; f: number; phase?: number }) {
  return kind === "hind" ? (
    <g transform={`rotate(${swing(f, 52, -38, phase)} 146 168)`}>
      <path d="M122 158L168 160 150 226 136 224Z" />
      <path transform={`rotate(${swing(f, 6, 52, phase)} 141 222)`} d="M135 217L150 217 145 264 152 275 135 275 136 264Z" />
    </g>
  ) : (
    <g transform={`rotate(${swing(f, -64, 22, phase)} 240 178)`}>
      <path d="M224 170L258 168 248 224 235 224Z" />
      <path transform={`rotate(${swing(f, 10, 72, phase)} 241 222)`} d="M235 217L248 217 244 262 251 273 235 273 237 262Z" />
    </g>
  );
}

/** One bar of the mark, swept back as a feather on the downstroke. */
function Feather({ d, fill, x, f, phase, to }: { d: string; fill: string; x: number; f: number; phase: number; to: [number, number, number, number] }) {
  const k = swing(f, 0, 1, phase, flap);
  const [tx, ty, deg, sy] = to;
  return <path d={d} fill={fill} transform={`translate(${x + tx * k} ${18 + ty * k}) rotate(${deg * k}) scale(1 ${1 + (sy - 1) * k}) translate(${-x} -18)`} />;
}

const SIGNAL_SOFT = "#4979c4"; // signal at 75% over ink, as on the site
const FAR = "#57585a"; // text at 32% over ink

function Pegasus({ f }: { f: number }) {
  return (
    <svg viewBox="0 0 400 300" width={WIDTH} style={{ overflow: "visible" }}>
      <g transform={`translate(0 ${swing(f, -7, 9)}) rotate(${swing(f, -2, 2)} 200 165)`}>
        <g fill={FAR}>
          <Leg kind="hind" f={f} phase={0.86} />
          <Leg kind="fore" f={f} phase={0.86} />
        </g>
        <g fill={C.text}>
          <path transform={`rotate(${swing(f, -6, 12)} 124 150)`} d="M134 142C112 134 92 142 74 166 62 182 50 188 34 188 54 204 82 198 98 180 108 168 118 164 130 164Z" />
          <path d="M214 138C190 148 168 134 146 136 126 138 116 154 121 172 126 188 144 196 162 190 184 194 212 202 240 197 256 193 264 182 264 168L250 140Z" />
          <g transform={`rotate(${swing(f, 3, -4)} 226 160)`}>
            <path d="M206 142C230 130 246 96 270 74L275 55 285 71C297 78 311 93 325 108 331 115 328 123 320 123L309 121C301 115 293 113 287 117 280 124 276 142 266 168 258 186 226 180 206 142Z" />
            <path d="M262 74L246 66 250 82 230 78 238 96 216 98 228 112 204 120 222 130 240 112 256 88Z" />
          </g>
          <Leg kind="hind" f={f} />
          <Leg kind="fore" f={f} />
        </g>
        <g transform="translate(104 20) scale(7.5)">
          <Feather d="M2 18L6 6h3.4L5.4 18z" fill={C.signal} x={3.7} f={f} phase={0.94} to={[5.2, 0.4, -122, 1.2]} />
          <Feather d="M7.4 18L11.4 2h3.4l-4 16z" fill={SIGNAL_SOFT} x={9.1} f={f} phase={0.97} to={[1.6, 0, -100, 1.15]} />
          <Feather d="M12.8 18l2.6-9H19l-2.6 9z" fill={C.long} x={14.6} f={f} phase={0} to={[-2, -0.4, -80, 1.25]} />
        </g>
      </g>
    </svg>
  );
}

/** The passing candles under the horse. Decoration only: no prices and no direction colours. */
const CANDLES = "M8 30h10v24H8zM12 22h2v40h-2zM38 22h10v18H38zM42 14h2v34h-2zM68 28h10v28H68zM72 20h2v42h-2zM98 38h10v20H98zM102 30h2v36h-2zM128 24h10v26h-10zM132 12h2v46h-2zM158 14h10v20h-10zM162 4h2v40h-2zM188 20h10v22h-10zM192 12h2v38h-2zM218 32h10v16h-10zM222 24h2v32h-2z";
function Track({ f }: { f: number }) {
  const k = WIDTH / 420;
  const x = -((f / (BEAT * 1.5)) % 1) * 240;
  return (
    <svg width={1920} height={72 * k} style={{ position: "absolute", left: 0, top: 540 + 172 * k, opacity: interpolate(f, [LEAVE, LEAVE + 7], [0.8, 0], clamp) }}>
      <g transform={`scale(${k}) translate(${x} 0)`} fill={C.ruleStrong}>
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={CANDLES} transform={`translate(${i * 240} 0)`} />
        ))}
      </g>
    </svg>
  );
}

/** The loader itself. It sits over the film and is gone once the wipe has crossed the frame. */
export function Opening() {
  const f = useCurrentFrame();
  const away = interpolate(f, [LEAVE, LEAVE + FLY], [0, 1], { ...clamp, easing: Easing.bezier(0.5, 0, 0.9, 0.55) });
  const wipe = interpolate(f, [WIPE_AT, WIPE_AT + WIPE], [0, 1], { ...clamp, easing: Easing.bezier(0.6, 0, 0.35, 1) });
  const pad = 0.18 * 1080;
  const bar = (right: number, color: string) => <div style={{ position: "absolute", top: 0, bottom: 0, width: 96, right: `calc(100% + ${right}px)`, background: color }} />;
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <div style={{ position: "absolute", top: 0, bottom: 0, left: -pad, right: -pad, background: C.ink, transform: `translateX(${wipe * (1.24 * 1920 + 0.36 * 1080)}px) skewX(${-SLANT}deg)` }}>
        {bar(38, C.signal)}
        {bar(173, SIGNAL_SOFT)}
        {bar(307, C.long)}
      </div>
      <Track f={f} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `translate(${away * 1.1 * 1920}px, ${away * -0.14 * 1080}px) rotate(${away * -7}deg)` }}>
        <Pegasus f={f} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/** Runs a cut after the opening: the cut starts under the wipe, on its own clock. */
export function WithOpening({ children }: { children: React.ReactNode }) {
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Sequence name="Film" from={sec(OPENING_SECONDS)}>
        {children}
      </Sequence>
      <Sequence name="Opening" durationInFrames={WIPE_AT + WIPE}>
        <Opening />
      </Sequence>
      <Audio src={staticFile("audio/opening.wav")} volume={0.55} />
    </AbsoluteFill>
  );
}
