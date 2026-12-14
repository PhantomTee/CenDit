import React, { useMemo } from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from "d3-force";
import { clusterTraders } from "../../../src/lib/positionMap";
import type { Film } from "../data";
import { Caption } from "../parts";
import { C, SANS, clamp, easeInOut, easeOut, num } from "../theme";

const HUES = ["#5b9bff", "#b48cff", "#2fd0c8", "#ff9d4d", "#ff6fb5", "#d4dc5a", "#7fd8ff", "#c9a27a"];
const LONER = "#6b7080";
const CX = 960;
const CY = 430;
// The map fits this box, leaving the bottom of the frame for type.
const FIT_W = 1560;
const FIT_H = 700;

const CAMP_X = 380;
const CAMP_GROW = 1.6;

type Node = SimulationNodeDatum & { id: number; r: number; name: string; band: string; size: number };

/** Runs the same kind of force layout the site uses, to completion, so every frame is deterministic. */
function layout(film: Film) {
  const traders = film.map.traders;
  const ids = traders.map((t) => t.traderId);
  const { edges, clusterOf, clusters } = clusterTraders(film.map.links, ids);
  const max = Math.max(...traders.map((t) => t.openPositions));
  const nodes: Node[] = traders.map((t) => ({ id: t.traderId, r: 16 + 58 * Math.sqrt(t.openPositions / max), name: t.name, band: t.band, size: t.openPositions }));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const links = edges.map((e) => ({ source: byId.get(e.a)!, target: byId.get(e.b)! }));
  const sim = forceSimulation(nodes)
    .force("link", forceLink(links).distance((l) => (l.source as Node).r + (l.target as Node).r + 16).strength(0.45))
    .force("charge", forceManyBody<Node>().strength((n) => -16 - n.r * 1.8))
    .force("collide", forceCollide<Node>((n) => n.r + 4))
    .force("x", forceX(0).strength(0.06))
    .force("y", forceY(0).strength(0.09))
    .stop();
  for (let i = 0; i < 420; i++) sim.tick();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, (n.x ?? 0) - n.r); x1 = Math.max(x1, (n.x ?? 0) + n.r);
    y0 = Math.min(y0, (n.y ?? 0) - n.r); y1 = Math.max(y1, (n.y ?? 0) + n.r);
  }
  // Re-centre on the cloud and find the scale that fits it in the frame.
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  for (const n of nodes) { n.x = (n.x ?? 0) - mx; n.y = (n.y ?? 0) - my; }
  const fit = Math.min(FIT_W / (x1 - x0), FIT_H / (y1 - y0), 2.2);
  return { nodes, links, clusterOf, clusters, byId, fit };
}

/** The second layout: only the split asset's holders, parted into a long camp and a short camp. */
function campLayout(film: Film, base: Node[], fit: number) {
  const asset = film.split?.asset;
  if (!asset) return new Map<number, { x: number; y: number; side: "long" | "short" }>();
  const side = new Map<number, "long" | "short">();
  for (const l of film.map.links) if (l.assetId === asset.id && (l.side === "long" || l.side === "short")) side.set(l.traderId, l.side);
  const nodes: Node[] = base.filter((n) => side.has(n.id)).map((n) => ({ ...n, r: n.r * fit * CAMP_GROW, x: (side.get(n.id) === "long" ? -1 : 1) * 300, y: 0 }));
  const sim = forceSimulation(nodes)
    .force("collide", forceCollide<Node>((n) => n.r + 8))
    .force("x", forceX<Node>((n) => (side.get(n.id) === "long" ? -CAMP_X : CAMP_X)).strength(0.25))
    .force("y", forceY(0).strength(0.12))
    .stop();
  for (let i = 0; i < 300; i++) sim.tick();
  return new Map(nodes.map((n) => [n.id, { x: (n.x ?? 0) / fit, y: (n.y ?? 0) / fit + 110 / fit, side: side.get(n.id)! }]));
}

/** Shot 8: the Position Map, redrawn as vectors from live data. Bubbles burst out on springs, links draw on,
 *  the camera dollies through the largest cluster, then the map parts into camps on the split asset. */
export function MapScene({ film }: { film: Film }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const L = useMemo(() => layout(film), [film]);
  const camps = useMemo(() => campLayout(film, L.nodes, L.fit), [film, L]);

  const S = 480; // the split starts here
  const colourOf = (id: number) => {
    const c = L.clusterOf.get(id);
    const idx = c === undefined ? -1 : L.clusters.findIndex((k) => k.id === c);
    return idx >= 0 && L.clusters[idx].members.length >= 2 ? HUES[idx % HUES.length] : LONER;
  };

  // Camera: dolly into the largest cluster, then back out.
  const big = L.clusters[0];
  const bc = big
    ? big.members.reduce((a, id) => {
        const n = L.byId.get(id)!;
        return { x: a.x + (n.x ?? 0) / big.members.length, y: a.y + (n.y ?? 0) / big.members.length };
      }, { x: 0, y: 0 })
    : { x: 0, y: 0 };
  const cam = interpolate(f, [200, 290, 400, 470], [0, 1, 1, 0], { ...clamp, easing: easeInOut });
  const zoom = L.fit * (1 + 0.5 * cam);
  const panX = -bc.x * cam;
  const panY = -bc.y * cam;

  const split = interpolate(f, [S, S + 90], [0, 1], { ...clamp, easing: easeInOut });
  const sideColour = (s: "long" | "short") => (s === "long" ? C.long : C.short);
  const asset = film.split?.asset;

  return (
    <AbsoluteFill style={{ background: C.ink, opacity: interpolate(f, [876, 900], [1, 0], clamp) }}>
      {/* The only gradient in the film: the map's soft vignette. */}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 44%, #17191d 0%, #111214 62%)" }} />
      <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <linearGradient id="foot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C.ink} stopOpacity={0} />
            <stop offset="0.45" stopColor={C.ink} stopOpacity={0.92} />
          </linearGradient>
        </defs>
        <g transform={`translate(${CX}, ${CY}) scale(${zoom}) translate(${panX}, ${panY})`}>
          {L.links.map((l, i) => {
            const a = l.source as Node;
            const b = l.target as Node;
            const draw = interpolate(f, [110 + (i % 40) * 1.5, 150 + (i % 40) * 1.5], [0, 1], { ...clamp, easing: easeOut });
            const len = Math.hypot((b.x ?? 0) - (a.x ?? 0), (b.y ?? 0) - (a.y ?? 0));
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={colourOf(a.id)}
                strokeOpacity={0.45 * (1 - split)}
                strokeWidth={1.6 / zoom}
                strokeDasharray={len}
                strokeDashoffset={len * (1 - draw)}
              />
            );
          })}
          {L.nodes.map((n) => {
            const d = Math.hypot(n.x ?? 0, n.y ?? 0);
            const pop = spring({ frame: f - 8 - d / 9, fps, config: { damping: 11, stiffness: 120, mass: 0.6 } });
            const camp = camps.get(n.id);
            const holder = !!camp;
            const sp = holder ? spring({ frame: f - S - (n.id % 9) * 2, fps, config: { damping: 16, stiffness: 90 } }) : 0;
            const x0 = (n.x ?? 0) * pop;
            const y0 = (n.y ?? 0) * pop;
            // In the split, holders move to their camp and the camera framing is reset; everyone else shrinks away.
            const x = holder ? x0 + (camp.x - x0) * sp : x0;
            const y = holder ? y0 + (camp.y - y0) * sp : y0;
            const r = n.r * pop * (holder ? 1 + (CAMP_GROW - 1) * sp : 1 - split);
            const fill = holder && split > 0.3 ? sideColour(camp.side) : colourOf(n.id);
            const pass = n.band === "Pass";
            const showName = n.r > 30 || (holder && split > 0.6);
            return (
              <g key={n.id} opacity={holder ? 1 : 1 - split}>
                <circle cx={x} cy={y} r={Math.max(0, r)} fill={fill} fillOpacity={holder && split > 0.3 ? (pass ? 0.9 : 0.28) : 0.82} stroke={fill} strokeWidth={holder && split > 0.3 && !pass ? 2.5 / L.fit : 0} />
                {showName && r * L.fit > 26 && (
                  <text x={x} y={y} dy="0.35em" textAnchor="middle" fontFamily={SANS} fontWeight={600} fontSize={Math.min(22, (r * L.fit) / 2.6) / L.fit} fill={holder && split > 0.3 && !pass ? C.text : "#0d0e10"}>
                    {n.name.length > 12 ? n.name.slice(0, 11) + "." : n.name}
                  </text>
                )}
              </g>
            );
          })}
        </g>
        {/* Keeps the type legible when the camera pushes the bubbles low. */}
        <rect x={0} y={800} width={1920} height={280} fill="url(#foot)" />
      </svg>

      {/* Camp labels on the split asset. */}
      {asset && (
        <div style={{ opacity: interpolate(f, [S + 70, S + 100], [0, 1], clamp) }}>
          {(["long", "short"] as const).map((s) => {
            const passN = s === "long" ? asset.passLong : asset.passShort;
            const restN = s === "long" ? asset.restLong : asset.restShort;
            return (
              <div key={s} style={{ position: "absolute", top: 96, left: CX + (s === "long" ? -CAMP_X : CAMP_X) - 220, width: 440, textAlign: "center" }}>
                <div style={{ fontFamily: SANS, fontSize: 44, fontWeight: 700, color: sideColour(s) }}>{s === "long" ? `Long ${asset.symbol}` : `Short ${asset.symbol}`}</div>
                <div style={{ ...num, fontSize: 24, color: C.quiet, marginTop: 6 }}>
                  {passN} pass, {restN} other
                </div>
              </div>
            );
          })}
          <div style={{ position: "absolute", right: 120, top: 96, fontFamily: SANS, fontSize: 22, color: C.quiet, textAlign: "right", lineHeight: 1.5 }}>
            Solid: passes the audit
            <br />
            Outline: Caution or Fail
          </div>
        </div>
      )}

      <Caption
        lines={["Where the top traders hold right now.", `${film.map.positions} open positions from Centaur. Linked when two traders hold 2 or more assets on the same side.`]}
        at={60}
        gap={34}
        out={190}
        size={52}
      />
      {big && (
        <Caption
          lines={[`Largest cluster: ${film.biggestCluster.size} traders, ${Math.round(film.biggestCluster.share * 100)}% of the positions.`, "Clusters show shared holdings, not that anyone copies anyone."]}
          at={230}
          gap={34}
          out={440}
          size={52}
        />
      )}
      {film.split && <Caption lines={[film.split.headline, "Bands are Centaur Audit computations. Not a signal to trade."]} at={S + 110} gap={40} out={860} size={52} />}
    </AbsoluteFill>
  );
}
