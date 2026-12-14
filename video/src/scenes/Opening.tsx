import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { Film } from "../data";
import { Caption, Label } from "../parts";
import { C, SANS, clamp, easeInOut, easeOut, num } from "../theme";

/** Shared with the next shot, so the red slope line carries straight across the cut. */
export function dropGeometry(film: Film) {
  const top = 200;
  const rowH = 62;
  const listX = 150;
  const listR = 1060;
  const axisX = 1420;
  const span = 610;
  const yRow = (rank: number) => top + (rank - 1) * rowH + rowH / 2;
  const yTrust = (r: number) => top + ((r - 1) / Math.max(1, film.n - 1)) * span;
  const from = { x: listR + 14, y: yRow(film.fall.rank) };
  const to = { x: axisX, y: yTrust(film.fall.trust) };
  return { top, rowH, listX, listR, axisX, span, yRow, yTrust, from, to };
}

const fmtRet = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;

/** Shots 1 and 2: the leaderboard by return types in, then the biggest faller drops to its rank by trust. */
export function Opening({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const g = dropGeometry(film);
  const D = 300; // the drop starts here

  const dim = interpolate(f, [D + 20, D + 50], [1, 0.16], { ...clamp, easing: easeOut });
  const slideOut = interpolate(f, [D + 30, D + 70], [0, 1], { ...clamp, easing: easeOut });
  const fallP = interpolate(f, [D + 80, D + 190], [0, 1], { ...clamp, easing: easeInOut });
  const axisP = interpolate(f, [D, D + 50], [0, 1], { ...clamp, easing: easeOut });
  const end = interpolate(f, [560, 600], [1, 0], clamp);
  const landed = interpolate(f, [D + 196, D + 226], [0, 1], { ...clamp, easing: easeOut });

  const px = g.from.x + (g.to.x - g.from.x) * fallP;
  const py = g.from.y + (g.to.y - g.from.y) * fallP;
  const rankNow = Math.round(film.fall.rank + (film.fall.trust - film.fall.rank) * fallP);
  const fallRow = film.board.find((r) => r.id === film.fall.id);

  const ticks = [1, 10, 20, 30, 40, 50].filter((t) => t <= film.n);

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <div style={{ opacity: end }}>
        <Label style={{ position: "absolute", left: g.listX, top: g.top - 62, opacity: interpolate(f, [4, 30], [0, 1], clamp) }}>
          Centaur leaderboard, rank by return, {film.window}
        </Label>

        {film.board.map((r, i) => {
          const at = 14 + i * 5;
          const inP = interpolate(f, [at, at + 18], [0, 1], { ...clamp, easing: easeOut });
          const isFall = r.id === film.fall.id;
          const y = g.yRow(r.rank) - g.rowH / 2;
          return (
            <div
              key={r.id}
              style={{
                position: "absolute",
                left: g.listX,
                top: y,
                width: g.listR - g.listX,
                height: g.rowH,
                display: "flex",
                alignItems: "center",
                borderBottom: `1px solid ${C.rule}`,
                opacity: inP * (isFall ? 1 : dim),
                transform: `translateY(${(1 - inP) * 18}px)`,
              }}
            >
              <span style={{ ...num, width: 100, fontSize: 30, color: C.quiet }}>#{r.rank}</span>
              <span style={{ fontFamily: SANS, fontSize: 40, fontWeight: 500, color: C.text, flex: 1, opacity: isFall ? 1 - slideOut * 0.8 : 1 }}>{r.name}</span>
              <span style={{ ...num, fontSize: 34, color: r.ret >= 0 ? C.long : C.short, opacity: isFall ? 1 - slideOut * 0.8 : 1 }}>
                {fmtRet(r.ret * interpolate(f, [at, at + 36], [0, 1], { ...clamp, easing: easeOut }))}
              </span>
            </div>
          );
        })}

        {/* The rank-by-trust axis. */}
        <div style={{ opacity: axisP }}>
          <Label style={{ position: "absolute", left: g.axisX - 20, top: g.top - 62 }}>Rank by trust, Audit Score</Label>
          <div style={{ position: "absolute", left: g.axisX, top: g.top, width: 1, height: g.span * axisP, background: C.ruleStrong }} />
          {Array.from({ length: film.n }, (_, i) => i + 1).map((r) => (
            <div key={r} style={{ position: "absolute", left: g.axisX - (ticks.includes(r) ? 12 : 5), top: g.yTrust(r), width: ticks.includes(r) ? 12 : 5, height: 1, background: C.ruleStrong, opacity: interpolate(f, [D + r * 0.8, D + 10 + r * 0.8], [0, 1], clamp) }} />
          ))}
          {ticks.map((t) => (
            <span key={t} style={{ ...num, position: "absolute", left: g.axisX - 70, top: g.yTrust(t) - 11, width: 50, textAlign: "right", fontSize: 18, color: C.quiet }}>
              {t}
            </span>
          ))}
        </div>

        {/* The drop: a red line draws behind the row as it slides to its rank by trust. */}
        {f >= D + 30 && fallRow && (
          <>
            <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
              <line x1={g.from.x} y1={g.from.y} x2={px} y2={py} stroke={C.short} strokeWidth={4} strokeLinecap="round" />
              <circle cx={g.from.x} cy={g.from.y} r={6} fill={C.short} opacity={slideOut} />
            </svg>
            <div
              style={{
                position: "absolute",
                left: px + 18 - (1 - slideOut) * 120,
                top: py - 30,
                height: 60,
                display: "flex",
                alignItems: "center",
                gap: 18,
                padding: "0 22px",
                background: C.slab,
                border: `1px solid ${fallP > 0.98 ? C.short : C.ruleStrong}`,
                borderRadius: 10,
                opacity: slideOut,
              }}
            >
              <span style={{ ...num, fontSize: 30, fontWeight: 700, color: fallP > 0 ? C.short : C.text }}>#{rankNow}</span>
              <span style={{ fontFamily: SANS, fontSize: 32, fontWeight: 600, color: C.text }}>{film.fall.name}</span>
            </div>
            <div style={{ ...num, position: "absolute", left: px + 18, top: py + 42, fontSize: 26, color: C.short, opacity: landed, transform: `translateY(${(1 - landed) * -10}px)` }}>
              {film.fall.trust - film.fall.rank} places down
            </div>
          </>
        )}
      </div>

      <Caption lines={[`The leaderboard puts ${film.fall.name} at #${film.fall.rank}.`, "Ranked by average return. Would you copy them?"]} at={60} out={D - 26} />
      <Caption
        lines={[`The audit puts them at #${film.fall.trust}.`, "Same traders, ranked by how far each record can be trusted."]}
        at={D + 150}
        gap={40}
        out={562}
      />
    </AbsoluteFill>
  );
}
