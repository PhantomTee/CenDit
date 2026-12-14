import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Film } from "../data";
import { Words } from "../parts";
import { C, SANS, clamp, easeInOut, easeOut } from "../theme";
import { dropGeometry } from "./Opening";

/** Shot 3: the slope line straightens and thickens into the tall bar of the mark; the short bar springs up beside it. */
export function Brand({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = dropGeometry(film);

  const S = 220; // mark size
  const mx = 640;
  const my = 540 - S / 2;
  const bar = { x: mx + (5 / 20) * S, y1: my + (2 / 20) * S, y2: my + (18 / 20) * S, w: (6 / 20) * S };

  const m = interpolate(f, [0, 42], [0, 1], { ...clamp, easing: easeInOut });
  const x1 = interpolate(m, [0, 1], [g.from.x, bar.x]);
  const y1 = interpolate(m, [0, 1], [g.from.y, bar.y1 + bar.w / 2]);
  const x2 = interpolate(m, [0, 1], [g.to.x, bar.x]);
  const y2 = interpolate(m, [0, 1], [g.to.y, bar.y2 - bar.w / 2]);
  const w = interpolate(m, [0, 1], [4, bar.w]);
  const blue = interpolate(m, [0.7, 1], [0, 1], clamp);

  const short = spring({ frame: f - 40, fps, config: { damping: 14, stiffness: 140, mass: 0.7 } });
  const wipe = interpolate(f, [52, 92], [100, 0], { ...clamp, easing: easeOut });
  const out = interpolate(f, [214, 240], [1, 0], clamp);

  return (
    <AbsoluteFill style={{ background: C.ink, opacity: out }}>
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        {m < 1 ? (
          <>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.short} strokeWidth={w} strokeLinecap="round" opacity={1 - blue} />
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={C.signal} strokeWidth={w} strokeLinecap="round" opacity={blue} />
          </>
        ) : (
          <rect x={bar.x - bar.w / 2} y={bar.y1} width={bar.w} height={bar.y2 - bar.y1} rx={(1.5 / 20) * S} fill={C.signal} />
        )}
        <rect x={mx + (12 / 20) * S} y={my + (18 / 20) * S - (9 / 20) * S * short} width={bar.w} height={(9 / 20) * S * short} rx={(1.5 / 20) * S} fill={C.pass} />
      </svg>
      <div style={{ position: "absolute", left: mx + S + 60, top: 540 - 108, clipPath: `inset(0 ${wipe}% 0 0)` }}>
        <div style={{ fontFamily: SANS, fontSize: 150, fontWeight: 700, letterSpacing: "-0.04em", color: C.text, lineHeight: 1 }}>CenDit</div>
        <div style={{ fontFamily: SANS, fontSize: 44, fontWeight: 500, color: C.quiet, marginTop: 14 }}>Centaur Audit</div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 150, display: "flex", justifyContent: "center" }}>
        <Words text="Do not copy the headline. Audit the trader." at={110} size={50} weight={500} color={C.text} />
      </div>
    </AbsoluteFill>
  );
}
