"use client";

/** Simple SVG equity curve: simulated cumulative percentage return after each copied position. */
export function EquityChart({ points }: { points: { i: number; equityPct: number }[] }) {
  const W = 640;
  const Hh = 220;
  const pad = { l: 48, r: 12, t: 12, b: 28 };
  if (points.length < 2) return <div className="state">Not enough copied positions to draw a curve.</div>;
  const ys = points.map((p) => p.equityPct);
  const min = Math.min(0, ...ys);
  const max = Math.max(0, ...ys);
  const span = max - min || 1;
  const n = points.length - 1;
  const x = (i: number) => pad.l + (i / n) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (Hh - pad.t - pad.b);
  const d = points.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.equityPct).toFixed(1)}`).join(" ");
  const last = ys[ys.length - 1];
  const ticks = [min, (min + max) / 2, max];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${Hh}`} role="img" aria-label={`Simulated equity curve over ${n} copied positions, ending at ${last.toFixed(2)} percent`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#2b3542" />
          <text x={pad.l - 6} y={y(t) + 4} fill="#a3b0bf" fontSize="11" textAnchor="end">
            {t.toFixed(1)}%
          </text>
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={y(0)} y2={y(0)} stroke="#a3b0bf" strokeDasharray="4 4" />
      <path d={d} fill="none" stroke={last >= 0 ? "#3fb950" : "#ff7b72"} strokeWidth="2.5" />
      <text x={pad.l} y={Hh - 8} fill="#a3b0bf" fontSize="11">
        Copied position 1
      </text>
      <text x={W - pad.r} y={Hh - 8} fill="#a3b0bf" fontSize="11" textAnchor="end">
        Position {n}
      </text>
    </svg>
  );
}
