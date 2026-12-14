import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { Film } from "../data";
import { Words } from "../parts";
import { C, SANS, clamp, easeOut, num } from "../theme";

/** Shot 4: the three most common downgrade reasons on today's top 50, each snapping in with its real count. */
export function Reasons({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const out = interpolate(f, [452, 480], [1, 0], clamp);
  return (
    <AbsoluteFill style={{ background: C.ink, opacity: out }}>
      <div style={{ position: "absolute", left: 150, top: 120 }}>
        <Words text="Returns are loud. Records are quiet." at={6} size={72} weight={700} />
        <Words text={`Why scores drop on Centaur's top ${film.n} traders, ${film.window}.`} at={30} size={32} weight={500} color={C.quiet} style={{ marginTop: 22 }} />
      </div>
      <div style={{ position: "absolute", left: 150, right: 150, top: 400, display: "flex", flexDirection: "column", gap: 64 }}>
        {film.reasons.map((r, i) => {
          const at = 80 + i * 48; // on the beat, about 0.8 s apart
          const snap = interpolate(f, [at, at + 14], [0, 1], { ...clamp, easing: easeOut });
          const grow = interpolate(f, [at + 6, at + 60], [0, r.count / film.n], { ...clamp, easing: easeOut });
          return (
            <div key={r.label} style={{ opacity: snap, transform: `translateX(${(1 - snap) * -40}px)` }}>
              <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
                <span style={{ fontFamily: SANS, fontSize: 58, fontWeight: 600, color: C.text, letterSpacing: "-0.02em" }}>{r.label}</span>
                <span style={{ ...num, fontSize: 40, color: C.quiet }}>
                  on <span style={{ color: C.text }}>{Math.round(grow * film.n)}</span> of {film.n}
                </span>
              </div>
              <div style={{ marginTop: 18, height: 8, background: C.rule, borderRadius: 4 }}>
                <div style={{ width: `${grow * 100}%`, height: "100%", background: C.short, borderRadius: 4 }} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 150, bottom: 70, fontFamily: SANS, fontSize: 24, color: C.quiet, opacity: interpolate(f, [200, 240], [0, 1], clamp) }}>
        Audit Scores and reasons are Centaur Audit computations from Centaur data.
      </div>
    </AbsoluteFill>
  );
}
