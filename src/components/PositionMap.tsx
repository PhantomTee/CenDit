"use client";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Band } from "@/lib/audit/score";
import type { MapAsset, MapLink, MapSide, MapTrader, PositionMapData } from "@/lib/data/types";
import { Avatar, BandBadge, Empty, ErrorState, FreshnessLabel, Loading, Pct, useApi, WindowToggle } from "./ui";

/* ------------------------------ Geometry ------------------------------ */

/** Landscape stage for wide screens, portrait for phones. */
const WIDE = { W: 1000, H: 680 };
const TALL = { W: 600, H: 820 };
const BAND_COLOR: Record<Band, string> = { Pass: "var(--pass)", Caution: "var(--caution)", Fail: "var(--fail)" };
const SIDE_COLOR: Record<MapSide, string> = { long: "var(--long)", short: "var(--short)", flat: "var(--quiet)" };

type Node = SimulationNodeDatum & ({ kind: "trader"; key: string; r: number; t: MapTrader } | { kind: "asset"; key: string; r: number; a: MapAsset });
type Edge = SimulationLinkDatum<Node> & { l: MapLink; source: Node | string; target: Node | string };

const traderR = (t: MapTrader) => Math.min(26, 7 + 3 * Math.sqrt(t.scored ?? 0));
const assetR = (a: MapAsset) => Math.min(42, 10 + 7 * Math.sqrt(a.holders));
const tKey = (id: number) => `t${id}`;
const aKey = (id: number) => `a${id}`;

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Band shape inside a trader bubble, so the band reads without colour too. */
function BandGlyph({ band, r }: { band: Band; r: number }) {
  const s = Math.max(3, r * 0.28);
  const c = BAND_COLOR[band];
  if (band === "Pass") return <circle r={s} style={{ fill: c }} />;
  if (band === "Caution") return <polygon points={`0,${-s * 1.15} ${s * 1.1},${s * 0.8} ${-s * 1.1},${s * 0.8}`} style={{ fill: c }} />;
  return <rect x={-s} y={-s} width={s * 2} height={s * 2} style={{ fill: c }} />;
}

/** Zoom and centre so every bubble and its label fits the stage. */
function fitView(nodes: Node[], W: number, H: number) {
  if (!nodes.length) return { k: 1, x: 0, y: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, (n.x ?? 0) - n.r - 30);
    x1 = Math.max(x1, (n.x ?? 0) + n.r + 30);
    y0 = Math.min(y0, (n.y ?? 0) - n.r - 10);
    y1 = Math.max(y1, (n.y ?? 0) + n.r + 22);
  }
  const k = Math.min(2.2, Math.max(0.4, Math.min((W - 24) / (x1 - x0), (H - 24) / (y1 - y0))));
  return { k, x: W / 2 - k * ((x0 + x1) / 2), y: H / 2 - k * ((y0 + y1) / 2) };
}

/* ------------------------------ Page ------------------------------ */

export function PositionMap() {
  const [window, setWindow] = useState<"1D" | "7D" | "30D">("30D");
  const res = useApi<PositionMapData>(`/api/map?window=${window}`);
  const [bands, setBands] = useState<Record<Band, boolean>>({ Pass: true, Caution: true, Fail: true });
  const [splitOnly, setSplitOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => setSelected(null), [window]);

  const data = res.state === "ok" ? res.data : null;

  // What is drawn: traders in the chosen bands that hold something open, and the assets they hold.
  const view = useMemo(() => {
    if (!data) return null;
    const traders = data.traders.filter((t) => bands[t.band] && t.openAssets > 0);
    const tIds = new Set(traders.map((t) => t.traderId));
    let links = data.links.filter((l) => tIds.has(l.traderId));
    let assets = data.assets.filter((a) => links.some((l) => l.assetId === a.id));
    if (splitOnly) {
      const keep = new Set(assets.filter((a) => a.split).map((a) => a.id));
      links = links.filter((l) => keep.has(l.assetId));
      assets = assets.filter((a) => keep.has(a.id));
    }
    const linked = new Set(links.map((l) => l.traderId));
    return { traders: traders.filter((t) => linked.has(t.traderId)), assets, links, idle: data.traders.filter((t) => t.openAssets === 0).length };
  }, [data, bands, splitOnly]);

  const splits = useMemo(() => (data ? data.assets.filter((a) => a.split) : []), [data]);
  const traderById = useMemo(() => new Map((data?.traders ?? []).map((t) => [t.traderId, t])), [data]);
  const assetById = useMemo(() => new Map((data?.assets ?? []).map((a) => [a.id, a])), [data]);

  return (
    <>
      <div className="filters" style={{ marginTop: ".4rem" }}>
        <WindowToggle value={window} onChange={setWindow} label="Audit window" />
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small muted" style={{ fontSize: ".76rem", marginBottom: ".25rem", padding: 0 }}>
            Show traders rated
          </legend>
          <div style={{ display: "flex", gap: ".9rem" }}>
            {(["Pass", "Caution", "Fail"] as const).map((b) => (
              <label key={b} className="check">
                <input type="checkbox" checked={bands[b]} onChange={(e) => setBands((x) => ({ ...x, [b]: e.target.checked }))} />
                <BandBadge band={b} />
              </label>
            ))}
          </div>
        </fieldset>
        <label className="check">
          <input type="checkbox" checked={splitOnly} onChange={(e) => setSplitOnly(e.target.checked)} />
          Only assets where Pass traders disagree
        </label>
      </div>

      {res.state === "loading" && <Loading what="the top 50 traders and their open positions" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && data && view && (
        <>
          <FreshnessLabel
            f={res.freshness}
            note="Bubbles are Centaur open positions now. Bands and scores are Centaur Audit computations for the chosen window."
          />
          {view.traders.length === 0 ? (
            <Empty message={splitOnly ? "No asset has Pass traders on the other side right now. Clear that filter to see every holding." : "No trader in these bands holds an open position. Tick another band."} />
          ) : (
            <div className="map-shell">
              <Stage key={`${window}-${splitOnly}-${bands.Pass}${bands.Caution}${bands.Fail}`} traders={view.traders} assets={view.assets} links={view.links} selected={selected} onSelect={setSelected} />
              <aside className="map-side" aria-label="Details">
                <Details
                  selected={selected}
                  data={data}
                  splits={splits}
                  traderById={traderById}
                  assetById={assetById}
                  onSelect={setSelected}
                  shown={{ traders: view.traders.length, assets: view.assets.length, idle: view.idle }}
                />
              </aside>
            </div>
          )}
          <AssetTable assets={data.assets} onSelect={(id) => setSelected(aKey(id))} />
          <p className="small muted">
            Read {data.positionsRead} open positions for the {data.traders.length} traders on the {data.window} leaderboard (GET /v2/positions/open).
            {data.truncated && " Centaur had more open positions than this map reads, so some holdings are missing."}
            {data.hiddenAssets > 0 && ` ${data.hiddenAssets} assets with the fewest holders are left off the map.`} Current returns use Centaur stored prices and
            can be provisional.
          </p>
        </>
      )}
    </>
  );
}

/* ------------------------------ Stage ------------------------------ */

function Stage({
  traders,
  assets,
  links,
  selected,
  onSelect,
}: {
  traders: MapTrader[];
  assets: MapAsset[];
  links: MapLink[];
  selected: string | null;
  onSelect: (k: string | null) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [{ W, H }] = useState(() => (matchMedia("(max-width: 760px)").matches ? TALL : WIDE));
  const simRef = useRef<Simulation<Node, Edge> | null>(null);
  const [, setFrame] = useState(0);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const homeRef = useRef({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ mode: "pan" | "node"; key?: string; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);

  // Build nodes and run the layout to rest before the first paint: no motion until someone drags.
  const { nodes, edges, byKey } = useMemo(() => {
    const nodes: Node[] = [
      ...assets.map((a, i): Node => {
        const ang = (i / Math.max(1, assets.length)) * Math.PI * 2;
        return { kind: "asset", key: aKey(a.id), r: assetR(a), a, x: W / 2 + Math.cos(ang) * 120, y: H / 2 + Math.sin(ang) * 120 };
      }),
      ...traders.map((t, i): Node => {
        const ang = (i / Math.max(1, traders.length)) * Math.PI * 2;
        return { kind: "trader", key: tKey(t.traderId), r: traderR(t), t, x: W / 2 + Math.cos(ang) * W * 0.3, y: H / 2 + Math.sin(ang) * H * 0.35 };
      }),
    ];
    const byKey = new Map(nodes.map((n) => [n.key, n]));
    const edges: Edge[] = links.map((l) => ({ l, source: tKey(l.traderId), target: aKey(l.assetId) }));
    return { nodes, edges, byKey };
  }, [traders, assets, links, W, H]);

  useEffect(() => {
    const sim = forceSimulation<Node, Edge>(nodes)
      .force(
        "link",
        forceLink<Node, Edge>(edges)
          .id((n) => n.key)
          .distance((e) => (e.source as Node).r + (e.target as Node).r + 52)
          .strength(0.35),
      )
      .force("charge", forceManyBody<Node>().strength((n) => -90 - n.r * 9))
      .force("collide", forceCollide<Node>().radius((n) => n.r + (n.kind === "trader" ? 14 : 8)).iterations(2))
      .force("x", forceX<Node>(W / 2).strength(H > W ? 0.11 : 0.03))
      .force("y", forceY<Node>(H / 2).strength(H > W ? 0.012 : 0.05))
      .stop();
    sim.tick(320);
    simRef.current = sim;
    const fit = fitView(nodes, W, H);
    homeRef.current = fit;
    setView(fit);
    sim.on("tick", () => setFrame((f) => f + 1));
    setFrame((f) => f + 1);
    return () => {
      sim.stop();
    };
  }, [nodes, edges]);

  // Hover or selection isolates a node and its direct neighbours.
  const focusKey = hover ?? selected;
  const near = useMemo(() => {
    if (!focusKey) return null;
    const s = new Set([focusKey]);
    for (const e of edges) {
      const a = (e.source as Node).key ?? e.source;
      const b = (e.target as Node).key ?? e.target;
      if (a === focusKey) s.add(b as string);
      if (b === focusKey) s.add(a as string);
    }
    return s;
  }, [focusKey, edges]);

  const toLocal = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
      return { x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k, sx: p.x, sy: p.y };
    },
    [view],
  );

  const zoomAt = (factor: number, cx = W / 2, cy = H / 2) =>
    setView((v) => {
      const k = Math.min(4, Math.max(0.5, v.k * factor));
      const f = k / v.k;
      return { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
    });

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, p.x, p.y);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = (e.target as Element).closest("[data-key]");
    const key = target?.getAttribute("data-key") ?? undefined;
    const p = toLocal(e.clientX, e.clientY) as { x: number; y: number; sx: number; sy: number };
    svgRef.current?.setPointerCapture(e.pointerId);
    drag.current = { mode: key ? "node" : "pan", key, sx: p.sx, sy: p.sy, vx: view.x, vy: view.y, moved: false };
    if (key) {
      const n = byKey.get(key);
      if (n) {
        n.fx = n.x;
        n.fy = n.y;
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toLocal(e.clientX, e.clientY) as { x: number; y: number; sx: number; sy: number };
    if (Math.abs(p.sx - d.sx) + Math.abs(p.sy - d.sy) > 3) d.moved = true;
    if (!d.moved) return;
    svgRef.current?.classList.add("dragging");
    if (d.mode === "pan") {
      setView((v) => ({ ...v, x: d.vx + (p.sx - d.sx), y: d.vy + (p.sy - d.sy) }));
    } else if (d.key) {
      const n = byKey.get(d.key);
      if (n) {
        n.fx = p.x;
        n.fy = p.y;
        simRef.current?.alphaTarget(0.25).restart();
      }
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    svgRef.current?.classList.remove("dragging");
    if (!d) return;
    if (d.mode === "node" && d.key) {
      const n = byKey.get(d.key);
      if (n) {
        n.fx = null;
        n.fy = null;
      }
      simRef.current?.alphaTarget(0);
      if (!d.moved) onSelect(selected === d.key ? null : d.key);
    } else if (!d.moved) {
      onSelect(null);
    }
  };

  const traderNodes = nodes.filter((n): n is Extract<Node, { kind: "trader" }> => n.kind === "trader");
  const assetNodes = nodes.filter((n): n is Extract<Node, { kind: "asset" }> => n.kind === "asset");
  const dim = (k: string) => (near && !near.has(k) ? "dim" : undefined);

  return (
    <div className="map-stage">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={`Position map: ${traderNodes.length} traders and ${assetNodes.length} assets. Use Tab to move between bubbles and Enter to open details.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          <g>
            {edges.map((e) => {
              const s = e.source as Node;
              const t = e.target as Node;
              const k = `${s.key}-${t.key}`;
              const on = near && near.has(s.key) && near.has(t.key) && (s.key === focusKey || t.key === focusKey);
              const n = e.l.long + e.l.short;
              return (
                <line
                  key={k}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  style={{ stroke: SIDE_COLOR[e.l.side] }}
                  strokeWidth={(1 + Math.log2(n)) * (on ? 1.8 : 1)}
                  strokeOpacity={near ? (on ? 0.9 : 0.05) : 0.32}
                />
              );
            })}
          </g>

          {assetNodes.map((n) => {
            const a = n.a;
            const total = Math.max(1, a.longTraders + a.shortTraders);
            const c = 2 * Math.PI * n.r;
            const longLen = (a.longTraders / total) * c;
            return (
              <g
                key={n.key}
                data-key={n.key}
                className={`node ${dim(n.key) ?? ""}`}
                transform={`translate(${n.x},${n.y})`}
                tabIndex={0}
                role="button"
                aria-pressed={selected === n.key}
                aria-label={`${a.symbol}: ${a.holders} traders hold it, ${a.longTraders} long, ${a.shortTraders} short${a.split ? ". Pass traders lean the other way" : ""}`}
                onMouseEnter={() => setHover(n.key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.key)}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(selected === n.key ? null : n.key);
                  }
                }}
              >
                {a.split && <circle r={n.r + 7} fill="none" style={{ stroke: "var(--caution)" }} strokeWidth={1.5} strokeDasharray="3 4" />}
                <circle className="ring" r={n.r} style={{ fill: "var(--slab)", stroke: selected === n.key ? "var(--text)" : "var(--rule-strong)" }} strokeWidth={selected === n.key ? 2.5 : 1} />
                <circle r={n.r - 2} fill="none" style={{ stroke: SIDE_COLOR.short }} strokeWidth={4} transform="rotate(-90)" strokeDasharray={`${c} 0`} opacity={a.shortTraders ? 0.95 : 0} />
                <circle r={n.r - 2} fill="none" style={{ stroke: SIDE_COLOR.long }} strokeWidth={4} transform="rotate(-90)" strokeDasharray={`${longLen * ((n.r - 2) / n.r)} ${c}`} />
                <text className="label asset" textAnchor="middle" dy="0.35em" style={{ fontSize: Math.max(9, Math.min(13, n.r * 0.5)) }}>
                  {a.symbol}
                </text>
              </g>
            );
          })}

          {traderNodes.map((n) => {
            const t = n.t;
            const showName = n.r >= 15 || focusKey === n.key || (near?.has(n.key) ?? false);
            return (
              <g
                key={n.key}
                data-key={n.key}
                className={`node ${dim(n.key) ?? ""}`}
                transform={`translate(${n.x},${n.y})`}
                tabIndex={0}
                role="button"
                aria-pressed={selected === n.key}
                aria-label={`${t.name}: ${t.band}, Audit Score ${t.score.toFixed(1)}, holds ${t.openAssets} assets open`}
                onMouseEnter={() => setHover(n.key)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.key)}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(selected === n.key ? null : n.key);
                  }
                }}
              >
                <circle
                  className="ring"
                  r={n.r}
                  style={{ fill: BAND_COLOR[t.band], stroke: BAND_COLOR[t.band] }}
                  fillOpacity={0.16}
                  strokeWidth={selected === n.key ? 3.5 : 1.75}
                  strokeDasharray={t.band === "Caution" ? "4 3" : undefined}
                />
                <BandGlyph band={t.band} r={n.r} />
                {showName && (
                  <text className="label" textAnchor="middle" y={n.r + 13}>
                    {t.name.length > 18 ? `${t.name.slice(0, 17)}…` : t.name}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      <div className="map-zoom" aria-label="Zoom">
        <button type="button" onClick={() => zoomAt(1.25)} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => zoomAt(1 / 1.25)} aria-label="Zoom out">
          −
        </button>
        <button type="button" onClick={() => setView(homeRef.current)} aria-label="Reset view" title="Reset view">
          ⟲
        </button>
      </div>
      <div className="map-legend" aria-hidden="true">
        <span>
          <i style={{ border: "2px solid var(--pass)" }} /> Trader, sized by scored calls
        </span>
        <span>
          <i style={{ border: "3px solid var(--long)", borderRightColor: "var(--short)" }} /> Asset, ring split long and short
        </span>
        <span>
          <i className="line" style={{ background: "var(--long)" }} /> long <i className="line" style={{ background: "var(--short)" }} /> short
        </span>
        <span>
          <i style={{ border: "1.5px dashed var(--caution)" }} /> Pass traders disagree
        </span>
      </div>
    </div>
  );
}

/* ------------------------------ Side panel ------------------------------ */

function SplitRow({ label, long, short }: { label: string; long: number; short: number }) {
  const total = long + short;
  return (
    <div className="split-row">
      <span className="muted">{label}</span>
      <span className="split-bar" aria-hidden="true">
        {total > 0 && (
          <>
            <b className="l" style={{ width: `${(long / total) * 100}%` }} />
            <b className="s" style={{ width: `${(short / total) * 100}%` }} />
          </>
        )}
      </span>
      <span className="mono small">
        <span className="pos">{long}L</span> <span className="neg">{short}S</span>
      </span>
    </div>
  );
}

function Details({
  selected,
  data,
  splits,
  traderById,
  assetById,
  onSelect,
  shown,
}: {
  selected: string | null;
  data: PositionMapData;
  splits: MapAsset[];
  traderById: Map<number, MapTrader>;
  assetById: Map<number, MapAsset>;
  onSelect: (k: string | null) => void;
  shown: { traders: number; assets: number; idle: number };
}) {
  if (selected?.startsWith("t")) {
    const t = traderById.get(Number(selected.slice(1)));
    if (t) {
      const mine = data.links.filter((l) => l.traderId === t.traderId).sort((a, b) => b.long + b.short - (a.long + a.short));
      return (
        <div className="panel">
          <div className="who" style={{ marginBottom: ".5rem" }}>
            <Avatar name={t.name} url={t.avatarUrl} />
            <div>
              <h2 style={{ margin: 0 }}>{t.name}</h2>
              {t.handle && <span className="handle">@{t.handle}</span>}
            </div>
          </div>
          <p style={{ display: "flex", gap: ".6rem", alignItems: "center", margin: ".2rem 0 .5rem" }}>
            <span className="score" style={{ fontSize: "1.6rem", color: BAND_COLOR[t.band] }}>
              {t.score.toFixed(1)}
            </span>
            <BandBadge band={t.band} />
            <span className="small muted mono">
              H#{t.headlineRank} A#{t.auditedRank}
            </span>
          </p>
          <p className="small">{t.plain}</p>
          <h3>Holding now</h3>
          <ul className="holders">
            {mine.map((l) => {
              const a = assetById.get(l.assetId);
              return (
                <li key={l.assetId}>
                  <button type="button" className="btn" style={{ minHeight: "1.8rem", padding: ".1rem .5rem" }} onClick={() => onSelect(aKey(l.assetId))}>
                    <span className="mono">{a?.symbol ?? `#${l.assetId}`}</span>
                  </button>
                  <span className={`side-${l.side} grow`}>
                    {l.side === "flat" ? "long and short" : l.side} {l.long + l.short > 1 ? `x${l.long + l.short}` : ""}
                  </span>
                  <span className="small">
                    <Pct v={l.meanOpenReturnPct} />
                  </span>
                </li>
              );
            })}
          </ul>
          <p style={{ marginTop: ".8rem" }}>
            <a className="btn primary" href={`/trader/${t.traderId}?window=${data.window}`}>
              Open audit receipt
            </a>
          </p>
        </div>
      );
    }
  }

  if (selected?.startsWith("a")) {
    const a = assetById.get(Number(selected.slice(1)));
    if (a) {
      const holders = data.links
        .filter((l) => l.assetId === a.id)
        .map((l) => ({ l, t: traderById.get(l.traderId)! }))
        .filter((x) => x.t)
        .sort((x, y) => y.t.score - x.t.score);
      return (
        <div className="panel">
          <h2 style={{ marginBottom: ".1rem" }}>
            <span className="mono">{a.symbol}</span> <span className="muted small" style={{ fontWeight: 400 }}>{a.name}</span>
          </h2>
          <p className="small muted">
            {a.holders} of the top {data.traders.length} traders hold it open. Mean open return <Pct v={a.meanOpenReturnPct} />.
          </p>
          <SplitRow label="Pass" long={a.passLong} short={a.passShort} />
          <SplitRow label="Others" long={a.restLong} short={a.restShort} />
          {a.split && (
            <p className="small" style={{ color: "var(--caution)" }}>
              Pass traders lean {a.passLong > a.passShort ? "long" : "short"} while Caution and Fail traders lean {a.restLong > a.restShort ? "long" : "short"}.
            </p>
          )}
          <h3>Holders, best audited first</h3>
          <ul className="holders">
            {holders.map(({ l, t }) => (
              <li key={t.traderId}>
                <BandBadge band={t.band} />
                <a className="grow" href={`/trader/${t.traderId}?window=${data.window}`} style={{ color: "var(--text)" }}>
                  {t.name}
                </a>
                <span className={`side-${l.side}`}>{l.side}</span>
              </li>
            ))}
          </ul>
        </div>
      );
    }
  }

  return (
    <div className="panel">
      <h2>Where the audited money sits</h2>
      <p className="small muted">
        {shown.traders} traders and {shown.assets} assets on the map.
        {shown.idle > 0 && ` ${shown.idle} leaderboard traders hold nothing open right now.`} Click a bubble to see its holdings, drag to rearrange, scroll to zoom.
      </p>
      <h3>Pass traders on the other side</h3>
      {splits.length === 0 ? (
        <p className="small muted">No asset right now. Pass traders and the rest lean the same way wherever both hold.</p>
      ) : (
        <ul className="holders">
          {splits.slice(0, 8).map((a) => (
            <li key={a.id}>
              <button type="button" className="btn" style={{ minHeight: "1.8rem", padding: ".1rem .5rem" }} onClick={() => onSelect(aKey(a.id))}>
                <span className="mono">{a.symbol}</span>
              </button>
              <span className="grow small">
                Pass <span className={a.passLong > a.passShort ? "pos" : "neg"}>{a.passLong > a.passShort ? "long" : "short"}</span>, others{" "}
                <span className={a.restLong > a.restShort ? "pos" : "neg"}>{a.restLong > a.restShort ? "long" : "short"}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------ Table view ------------------------------ */

function AssetTable({ assets, onSelect }: { assets: MapAsset[]; onSelect: (id: number) => void }) {
  if (!assets.length) return null;
  return (
    <details style={{ marginTop: "1rem" }}>
      <summary className="small" style={{ cursor: "pointer" }}>
        Show the map as a table ({assets.length} assets)
      </summary>
      <div className="table-wrap" style={{ marginTop: ".5rem" }}>
        <table>
          <thead>
            <tr>
              <th scope="col">Asset</th>
              <th scope="col" className="num">Holders</th>
              <th scope="col" className="num">Long</th>
              <th scope="col" className="num">Short</th>
              <th scope="col" className="num">Pass long</th>
              <th scope="col" className="num">Pass short</th>
              <th scope="col" className="num">Mean open return</th>
              <th scope="col">Pass traders disagree</th>
            </tr>
          </thead>
          <tbody>
            {assets.map((a) => (
              <tr key={a.id}>
                <td>
                  <button type="button" className="btn" style={{ minHeight: "1.8rem", padding: ".1rem .5rem" }} onClick={() => onSelect(a.id)}>
                    <span className="mono">{a.symbol}</span>
                  </button>{" "}
                  <span className="muted small">{a.name}</span>
                </td>
                <td className="num">{a.holders}</td>
                <td className="num pos">{a.longTraders}</td>
                <td className="num neg">{a.shortTraders}</td>
                <td className="num">{a.passLong}</td>
                <td className="num">{a.passShort}</td>
                <td className="num">
                  <Pct v={a.meanOpenReturnPct} />
                </td>
                <td>{a.split ? <span style={{ color: "var(--caution)" }}>Yes</span> : <span className="muted">No</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
