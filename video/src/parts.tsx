import React from "react";
import { AbsoluteFill, interpolate, OffthreadVideo, staticFile, useCurrentFrame, Img } from "remotion";
import { C, SANS, clamp, easeOut, easeInOut, num } from "./theme";

/** A line of type that rises in word by word from behind a mask, and drops out the same way. */
export function Words({
  text,
  at = 0,
  out,
  size = 60,
  weight = 600,
  color = C.text,
  stagger = 3,
  style,
}: {
  text: string;
  at?: number;
  out?: number;
  size?: number;
  weight?: number;
  color?: string;
  stagger?: number;
  style?: React.CSSProperties;
}) {
  const f = useCurrentFrame();
  const words = text.split(" ");
  return (
    <div style={{ fontFamily: SANS, fontSize: size, fontWeight: weight, color, letterSpacing: "-0.02em", lineHeight: 1.12, display: "flex", flexWrap: "wrap", columnGap: size * 0.26, ...style }}>
      {words.map((w, i) => {
        const inP = interpolate(f, [at + i * stagger, at + i * stagger + 22], [0, 1], { ...clamp, easing: easeOut });
        const outP = out === undefined ? 0 : interpolate(f, [out + i * 1.5, out + i * 1.5 + 14], [0, 1], { ...clamp, easing: easeInOut });
        return (
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: size * 0.12, marginBottom: -size * 0.12 }}>
            <span style={{ display: "inline-block", transform: `translateY(${(1 - inP) * 110 - outP * 110}%)` }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
}

/** A number that counts on tabular figures, so its width never jiggles. */
export function Count({ from = 0, to, at, dur = 40, digits = 0, prefix = "", suffix = "", style }: { from?: number; to: number; at: number; dur?: number; digits?: number; prefix?: string; suffix?: string; style?: React.CSSProperties }) {
  const f = useCurrentFrame();
  const v = interpolate(f, [at, at + dur], [from, to], { ...clamp, easing: easeOut });
  return <span style={{ ...num, ...style }}>{prefix + v.toFixed(digits) + suffix}</span>;
}

/** The caption block every footage shot uses: bottom left, one or two lines. */
export function Caption({ lines, at, gap = 70, out, size = 54 }: { lines: string[]; at: number; gap?: number; out?: number; size?: number }) {
  return (
    <div style={{ position: "absolute", left: 120, bottom: 70, display: "flex", flexDirection: "column", gap: 14, maxWidth: 1300 }}>
      {lines.map((l, i) => (
        <Words key={i} text={l} at={at + i * gap} out={out} size={i === 0 ? size : size * 0.62} weight={i === 0 ? 600 : 500} color={i === 0 ? C.text : C.quiet} />
      ))}
    </div>
  );
}

/**
 * Footage on a slab with a 1 px rule. It arrives tilted back in 3D and settles flat.
 * camera: keyframes of [frame, scale, x, y] for a push or pan across the footage.
 */
export function Slab({
  src,
  still,
  at = 0,
  width = 1440,
  trimBefore = 0,
  rate = 1,
  camera = [],
  dim = 0,
  style,
}: {
  src?: string;
  still?: string;
  at?: number;
  width?: number;
  trimBefore?: number;
  rate?: number;
  camera?: [number, number, number, number][];
  dim?: number;
  style?: React.CSSProperties;
}) {
  const f = useCurrentFrame();
  const p = interpolate(f, [at, at + 48], [0, 1], { ...clamp, easing: easeOut });
  const tilt = (1 - p) * 14;
  const lift = (1 - p) * 160;
  const height = (width * 9) / 16;
  let scale = 1;
  let x = 0;
  let y = 0;
  if (camera.length) {
    const fr = camera.map((k) => k[0]);
    const o = { ...clamp, easing: easeInOut };
    scale = interpolate(f, fr, camera.map((k) => k[1]), o);
    x = interpolate(f, fr, camera.map((k) => k[2]), o);
    y = interpolate(f, fr, camera.map((k) => k[3]), o);
  }
  return (
    <AbsoluteFill style={{ perspective: 2200, alignItems: "center", justifyContent: "center", top: -84, ...style }}>
      <div
        style={{
          width,
          height,
          transform: `translateY(${lift}px) rotateX(${tilt}deg) scale(${0.94 + 0.06 * p})`,
          opacity: interpolate(p, [0, 0.35], [0, 1], clamp),
          borderRadius: 14,
          overflow: "hidden",
          border: `1px solid ${C.ruleStrong}`,
          background: C.slab,
          position: "relative",
        }}
      >
        <div style={{ position: "absolute", inset: 0, transform: `scale(${scale}) translate(${x}px, ${y}px)`, transformOrigin: "50% 50%" }}>
          {src ? (
            <OffthreadVideo src={staticFile(src)} muted trimBefore={trimBefore} playbackRate={rate} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
          ) : still ? (
            <Img src={staticFile(still)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
          ) : null}
        </div>
        {dim > 0 && <div style={{ position: "absolute", inset: 0, background: C.ink, opacity: dim }} />}
      </div>
    </AbsoluteFill>
  );
}

/** The Pegasus mark: three slanted bars, the same paths as the site. grow 0 to 1 raises them from the baseline. */
export function Mark({ size = 120, grow = 1 }: { size?: number; grow?: number | [number, number, number] }) {
  const g = Array.isArray(grow) ? grow : [grow, grow, grow];
  const bar = (d: string, fill: string, k: number, opacity = 1) => (
    <path d={d} fill={fill} opacity={opacity} style={{ transformBox: "fill-box", transformOrigin: "50% 100%", transform: `scaleY(${k})` }} />
  );
  return (
    <svg width={size} height={size} viewBox="0 0 20 20">
      {bar("M2 18L6 6h3.4L5.4 18z", C.signal, g[0])}
      {bar("M7.4 18L11.4 2h3.4l-4 16z", C.signal, g[1], 0.75)}
      {bar("M12.8 18l2.6-9H19l-2.6 9z", C.long, g[2])}
    </svg>
  );
}

/** A quiet label above a column or a piece of footage. */
export function Label({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <div style={{ fontFamily: SANS, fontSize: 22, fontWeight: 500, color: C.quiet, ...style }}>{children}</div>;
}
