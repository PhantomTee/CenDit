"use client";
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type Simulation, type SimulationLinkDatum, type SimulationNodeDatum } from "d3-force";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Band } from "@/lib/audit/score";
import type { MapAsset, MapSide, MapTrader, PositionMapData } from "@/lib/data/types";
import { assetSlug, clusterTraders, findAsset, MIN_SHARED_ASSETS, splitHeadline, type TraderCluster, type TraderEdge } from "@/lib/positionMap";
import { Avatar, BandBadge, Empty, ErrorState, FreshnessLabel, Loading, Pct, useApi } from "./ui";

/* ------------------------------ Model ------------------------------ */

/** Landscape stage for wide screens, portrait for phones. */
const WIDE = { W: 1000, H: 700 };
const TALL = { W: 600, H: 820 };
const BAND_COLOR: Record<Band, string> = { Pass: "var(--pass)", Caution: "var(--caution)", Fail: "var(--fail)" };
const SIDE_COLOR: Record<MapSide, string> = { long: "var(--long)", short: "var(--short)", flat: "var(--loner)" };
const CLUSTER_HUES = 8;
const CAMP: Record<MapSide, number> = { long: -1, short: 1, flat: 0 };

type ColourBy = "cluster" | "band" | "side";
type Win = "1D" | "7D" | "30D";

interface Bubble {
  t: MapTrader;
  /** Open positions in view: all of the trader's, or only those in the chosen asset. */
  size: number;
  /** Percent of every open position in view. */
  share: number;
  /** Net side in the chosen asset; null on the all-assets view. */
  side: MapSide | null;
  cluster: number | null;
  rank: number;
}

interface Model {
  bubbles: Bubble[];
  total: number;
  edges: TraderEdge[];
  clusters: TraderCluster[];
  clusterShare: Map<number, number>;
}

function buildModel(data: PositionMapData, focus: number | null): Model {
  const byId = new Map(data.traders.map((t) => [t.traderId, t]));
  const size = new Map<number, number>();
  const side = new Map<number, MapSide>();
  for (const l of data.links) {
    if (!byId.has(l.traderId) || (focus !== null && l.assetId !== focus)) continue;
    size.set(l.traderId, (size.get(l.traderId) ?? 0) + l.long + l.short);
    if (focus !== null) side.set(l.traderId, l.side);
  }
  const ids = [...size.keys()];
  const c = clusterTraders(data.links, ids, { assetId: focus });
  const total = ids.reduce((s, id) => s + (size.get(id) ?? 0), 0) || 1;
  const bubbles: Bubble[] = ids
    .map((id) => ({
      t: byId.get(id)!,
      size: size.get(id) ?? 0,
      share: ((size.get(id) ?? 0) / total) * 100,
      side: side.get(id) ?? null,
      cluster: c.clusterOf.get(id) ?? null,
      rank: 0,
    }))
    .sort((a, b) => b.size - a.size || b.t.score - a.t.score || a.t.traderId - b.t.traderId);
  bubbles.forEach((b, i) => (b.rank = i + 1));
  const clusterShare = new Map(c.clusters.map((k) => [k.id, (k.members.reduce((s, m) => s + (size.get(m) ?? 0), 0) / total) * 100]));
  return { bubbles, total, edges: c.edges, clusters: c.clusters, clusterShare };
}

function colourFor(b: Bubble, by: ColourBy, grouped: boolean) {
  if (by === "band") return BAND_COLOR[b.t.band];
  if (by === "side") return b.side ? SIDE_COLOR[b.side] : "var(--loner)";
  return grouped && b.cluster !== null ? `var(--k${((b.cluster - 1) % CLUSTER_HUES) + 1})` : "var(--loner)";
}

const sideWord = (s: MapSide) => (s === "flat" ? "long and short" : s);
const fmtShare = (v: number) => (v >= 10 ? v.toFixed(0) : v.toFixed(1));

/* ------------------------------ Page ------------------------------ */

/** `initialAsset` is the asset a share link names (symbol or id); the map opens on it once the data loads. */
export function PositionMap({ initialAsset }: { initialAsset?: string } = {}) {
  const [win, setWin] = useState<Win>("30D");
  const res = useApi<PositionMapData>(`/api/map?window=${win}`);
  const data = res.state === "ok" ? res.data : null;
  const [focus, setFocus] = useState<number | null>(null);
  const [colourBy, setColourBy] = useState<ColourBy>("cluster");
  const [grouped, setGrouped] = useState(true);
  const [hidden, setHidden] = useState<Set<number>>(() => new Set());
  const [selected, setSelected] = useState<number | null>(null);
  const [listOpen, setListOpen] = useState(true);

  useEffect(() => {
    setSelected(null);
    setHidden(new Set());
  }, [win, focus]);
  // An asset can drop off the map when the window changes.
  useEffect(() => {
    if (data && focus !== null && !data.assets.some((a) => a.id === focus)) setFocus(null);
  }, [data, focus]);

  const chooseFocus = useCallback((id: number | null) => {
    setFocus(id);
    setColourBy(id === null ? "cluster" : "side");
  }, []);

  // Open on the asset from the link, once.
  const pending = useRef(initialAsset);
  useEffect(() => {
    if (!data || pending.current === undefined) return;
    const a = findAsset(data.assets, pending.current);
    pending.current = undefined;
    if (a) chooseFocus(a.id);
  }, [data, chooseFocus]);

  // Keep the address bar on the asset in view, so copying it shares the same split.
  useEffect(() => {
    if (!data || pending.current !== undefined) return;
    const a = focus === null ? null : data.assets.find((x) => x.id === focus);
    const path = a ? `/map/${assetSlug(a)}` : "/map";
    if (globalThis.location && location.pathname !== path) history.replaceState(history.state, "", path);
    document.title = a ? `${a.symbol}: where the audited traders sit - Centaur Audit` : "Position map - Centaur Audit";
  }, [data, focus]);

  const model = useMemo(() => (data ? buildModel(data, focus) : null), [data, focus]);
  const asset = data && focus !== null ? data.assets.find((a) => a.id === focus) ?? null : null;
  const toggleHidden = (id: number) =>
    setHidden((h) => {
      const n = new Set(h);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <>
      {res.state === "loading" && <Loading what="the top 50 traders and their open positions" />}
      {res.state === "error" && <ErrorState message={res.message} code={res.code} />}
      {res.state === "ok" && data && model && (
        <>
          <FreshnessLabel
            f={res.freshness}
            note="Bubbles are Centaur open positions now. Clusters, bands and scores are Centaur Audit computations for the chosen window."
          />
          <div className={`bm${listOpen ? "" : " list-closed"}`}>
            <div className="bm-stage">
              {model.bubbles.length === 0 ? (
                <div className="bm-empty">
                  <Empty message={focus === null ? "No trader on this leaderboard holds an open position right now." : "No top trader holds this asset open now. Pick another asset."} />
                </div>
              ) : (
                <Stage
                  key={`${win}-${focus}-${grouped}`}
                  model={model}
                  grouped={grouped}
                  colourBy={colourBy}
                  hidden={hidden}
                  selected={selected}
                  onSelect={setSelected}
                  hideLegend={selected !== null}
                />
              )}
              <FocusCard
                data={data}
                model={model}
                asset={asset}
                focus={focus}
                onFocus={chooseFocus}
                colourBy={colourBy}
                onColourBy={setColourBy}
                grouped={grouped}
                win={win}
                onWin={setWin}
                sample={res.freshness.source === "sample"}
              />
              <button type="button" className="bm-list-toggle" aria-expanded={listOpen} onClick={() => setListOpen((o) => !o)}>
                <ListIcon />
                Trader list
              </button>
              {selected !== null && (
                <TraderCard
                  data={data}
                  model={model}
                  id={selected}
                  focus={focus}
                  grouped={grouped}
                  onFocus={chooseFocus}
                  onClose={() => setSelected(null)}
                />
              )}
            </div>
            {listOpen && (
              <TraderList
                model={model}
                colourBy={colourBy}
                grouped={grouped}
                onGrouped={setGrouped}
                hidden={hidden}
                onToggle={toggleHidden}
                selected={selected}
                onSelect={setSelected}
                asset={asset}
              />
            )}
          </div>
          <AssetTable assets={data.assets} onSelect={chooseFocus} />
          <p className="small muted">
            Read {data.positionsRead} open positions for the {data.traders.length} traders on the {data.window} leaderboard (GET /v2/positions/open).
            {data.truncated && " Centaur had more open positions than this map reads, so some holdings are missing."}
            {data.hiddenAssets > 0 && ` ${data.hiddenAssets} assets with the fewest holders are left off the map.`} Current returns use Centaur stored prices and
            can be provisional. <a href="/methodology#map">How clusters are found</a>.
          </p>
        </>
      )}
    </>
  );
}

/* ------------------------------ Focus card (top left) ------------------------------ */

function FocusCard({
  data,
  model,
  asset,
  focus,
  onFocus,
  colourBy,
  onColourBy,
  grouped,
  win,
  onWin,
  sample,
}: {
  data: PositionMapData;
  model: Model;
  asset: MapAsset | null;
  focus: number | null;
  onFocus: (id: number | null) => void;
  colourBy: ColourBy;
  onColourBy: (c: ColourBy) => void;
  grouped: boolean;
  win: Win;
  onWin: (w: Win) => void;
  sample: boolean;
}) {
  const top = model.clusters[0];
  const splits = data.assets.filter((a) => a.split);
  const modes: [ColourBy, string][] = focus === null ? [["cluster", "Cluster"], ["band", "Audit band"]] : [["side", "Side"], ["cluster", "Cluster"], ["band", "Audit band"]];
  return (
    <div className="bm-card">
      <label className="sr-only" htmlFor="bm-focus">
        Positions to map
      </label>
      <select id="bm-focus" className="bm-pick" value={focus ?? ""} onChange={(e) => onFocus(e.target.value === "" ? null : Number(e.target.value))}>
        <option value="">All open positions</option>
        {data.assets.map((a) => (
          <option key={a.id} value={a.id}>
            {a.symbol} ({a.holders} {a.holders === 1 ? "holder" : "holders"})
          </option>
        ))}
      </select>

      {asset ? (
        <>
          <p className="bm-sub">
            {asset.name}. <span className="pos">{asset.longTraders} long</span>, <span className="neg">{asset.shortTraders} short</span>, mean open return{" "}
            <Pct v={asset.meanOpenReturnPct} />.
          </p>
          {asset.split && (
            <p className="bm-flag">
              Pass traders lean {asset.passLong > asset.passShort ? "long" : "short"}. Caution and Fail traders lean {asset.restLong > asset.restShort ? "long" : "short"}.
            </p>
          )}
          <ShareSplit asset={asset} win={win} sample={sample} />
        </>
      ) : (
        <p className="bm-sub">
          {model.bubbles.length} traders hold {model.total} open positions.
        </p>
      )}
      {top && grouped && (
        <p className="bm-sub">
          Largest cluster: <b>{top.members.length} traders</b> with {fmtShare(model.clusterShare.get(top.id) ?? 0)}% of the positions.
        </p>
      )}
      {focus === null && splits.length > 0 && (
        <p className="bm-sub">
          Pass traders on the other side:{" "}
          {splits.slice(0, 4).map((a) => (
            <button key={a.id} type="button" className="bm-chip" onClick={() => onFocus(a.id)}>
              {a.symbol}
            </button>
          ))}
        </p>
      )}

      <div className="bm-row">
        <div className="seg" role="group" aria-label="Colour bubbles by">
          {modes.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={colourBy === k} onClick={() => onColourBy(k)}>
              {label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Audit window">
          {(["1D", "7D", "30D"] as const).map((w) => (
            <button key={w} type="button" aria-pressed={win === w} onClick={() => onWin(w)}>
              {w}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ Share an asset split ------------------------------ */

/**
 * Share the split on one asset. The link opens the map on that asset, and X and Telegram show the split card
 * (map/[asset]/opengraph-image.tsx) when it is posted. Nothing is posted automatically.
 */
function ShareSplit({ asset, win, sample }: { asset: MapAsset; win: Win; sample: boolean }) {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(globalThis.location?.origin ?? ""), []);
  const path = `/map/${assetSlug(asset)}`;
  const url = `${origin}${path}`;
  // The card uses 30D audit bands, so the text quotes the split only when the map is on 30D too.
  const text = win === "30D" ? `${splitHeadline(asset)} Top Centaur traders, audited.` : `Where the top Centaur traders sit on ${asset.symbol} now, audited.`;
  const full = `${sample ? "Sample data. " : ""}${text}`;
  return (
    <div className="bm-share-row" role="group" aria-label={`Share the ${asset.symbol} split`}>
      <a className="bm-mini primary" href={`https://x.com/intent/post?text=${encodeURIComponent(full)}&url=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
        Share on X
      </a>
      <a className="bm-mini" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(full)}`} target="_blank" rel="noopener noreferrer">
        Telegram
      </a>
      <button
        type="button"
        className="bm-mini"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      <a className="bm-mini" href={`${path}/opengraph-image`} download={`${asset.symbol.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-split-card.png`}>
        Download PNG
      </a>
      <a className="bm-mini" href={`${path}/opengraph-image`} target="_blank" rel="noopener noreferrer">
        See card
      </a>
    </div>
  );
}

/* ------------------------------ Stage ------------------------------ */

type Node = SimulationNodeDatum & { id: number; r: number; b: Bubble };
type Edge = SimulationLinkDatum<Node> & { e: TraderEdge; source: Node | number; target: Node | number };

/** Zoom and centre so every bubble fits the stage, right of `left` (the floating card's edge, in stage units). */
function fitView(nodes: Node[], W: number, H: number, left = 0) {
  if (!nodes.length) return { k: 1, x: 0, y: 0 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of nodes) {
    x0 = Math.min(x0, (n.x ?? 0) - n.r);
    x1 = Math.max(x1, (n.x ?? 0) + n.r);
    y0 = Math.min(y0, (n.y ?? 0) - n.r);
    y1 = Math.max(y1, (n.y ?? 0) + n.r);
  }
  const pad = 40;
  const room = W - left;
  const k = Math.min(1.4, Math.max(0.35, Math.min((room - pad * 2) / (x1 - x0), (H - pad * 2) / (y1 - y0))));
  return { k, x: left + room / 2 - k * ((x0 + x1) / 2), y: H / 2 - k * ((y0 + y1) / 2) };
}

/** How far the floating top-left card reaches into the stage, in stage units. Zero when it sits above the map (phones). */
function cardInset(svg: SVGSVGElement | null, W: number, H: number) {
  const card = svg?.parentElement?.querySelector<HTMLElement>(".bm-card");
  if (!svg || !card || getComputedStyle(card).position !== "absolute") return 0;
  const rect = svg.getBoundingClientRect();
  const s = Math.min(rect.width / W, rect.height / H);
  if (!s) return 0;
  const ox = (rect.width - W * s) / 2;
  const inset = (card.getBoundingClientRect().right - rect.left - ox + 8) / s;
  return Math.max(0, Math.min(W * 0.45, inset));
}

/** First name, cut to what fits inside the bubble. */
function fitName(name: string, r: number, font: number) {
  const max = Math.max(3, Math.floor((r * 1.55) / (font * 0.58)));
  const first = name.split(/\s+/)[0] ?? name;
  const pick = name.length <= max ? name : first;
  return pick.length <= max ? pick : `${pick.slice(0, max - 1)}…`;
}

function Stage({
  model,
  grouped,
  colourBy,
  hidden,
  selected,
  onSelect,
  hideLegend,
}: {
  model: Model;
  grouped: boolean;
  colourBy: ColourBy;
  hidden: Set<number>;
  selected: number | null;
  onSelect: (id: number | null) => void;
  hideLegend: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [{ W, H }] = useState(() => (matchMedia("(max-width: 760px)").matches ? TALL : WIDE));
  const simRef = useRef<Simulation<Node, Edge> | null>(null);
  const [, setFrame] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const homeRef = useRef({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ mode: "pan" | "node"; id?: number; sx: number; sy: number; vx: number; vy: number; moved: boolean } | null>(null);

  // Bubbles start on a sunflower spiral and settle into a packed cloud before the first paint.
  const { nodes, edges, byId } = useMemo(() => {
    const max = Math.max(1, ...model.bubbles.map((b) => b.size));
    const nodes: Node[] = model.bubbles.map((b, i) => {
      const ang = i * 2.399963;
      const rad = 16 * Math.sqrt(i + 1);
      return { id: b.t.traderId, b, r: 9 + 36 * Math.sqrt(b.size / max), x: W / 2 + Math.cos(ang) * rad, y: H / 2 + Math.sin(ang) * rad };
    });
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const edges: Edge[] = grouped ? model.edges.filter((e) => byId.has(e.a) && byId.has(e.b)).map((e) => ({ e, source: byId.get(e.a)!, target: byId.get(e.b)! })) : [];
    return { nodes, edges, byId };
  }, [model, grouped, W, H]);

  useEffect(() => {
    const tall = H > W;
    const sim = forceSimulation<Node, Edge>(nodes)
      .force(
        "link",
        forceLink<Node, Edge>(edges)
          .id((n) => n.id)
          .distance((e) => (e.source as Node).r + (e.target as Node).r + 16)
          .strength(0.45),
      )
      .force("charge", forceManyBody<Node>().strength((n) => -16 - n.r * 1.8))
      .force("collide", forceCollide<Node>().radius((n) => n.r + 3).iterations(3))
      // On one asset, longs gather on one side and shorts on the other (top and bottom on a phone).
      .force("x", forceX<Node>((n) => (!tall && n.b.side ? W / 2 + CAMP[n.b.side] * W * 0.14 : W / 2)).strength((n) => (!tall && n.b.side ? 0.12 : tall ? 0.09 : 0.05)))
      .force("y", forceY<Node>((n) => (tall && n.b.side ? H / 2 + CAMP[n.b.side] * H * 0.14 : H / 2)).strength((n) => (tall && n.b.side ? 0.1 : tall ? 0.035 : 0.075)))
      .stop();
    sim.tick(420);
    simRef.current = sim;
    const fit = fitView(nodes, W, H, cardInset(svgRef.current, W, H));
    homeRef.current = fit;
    setView(fit);
    sim.on("tick", () => setFrame((f) => f + 1));
    setFrame((f) => f + 1);
    return () => {
      sim.stop();
    };
  }, [nodes, edges, W, H]);

  // Hover or selection lights a bubble and the rest of its cluster.
  const focusId = hover ?? selected;
  const lit = useMemo(() => {
    if (focusId === null) return null;
    const n = byId.get(focusId);
    if (!n) return null;
    const s = new Set([focusId]);
    if (grouped && n.b.cluster !== null) for (const m of nodes) if (m.b.cluster === n.b.cluster) s.add(m.id);
    return s;
  }, [focusId, byId, nodes, grouped]);

  const toLocal = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0, sx: 0, sy: 0 };
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
      return { x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k, sx: p.x, sy: p.y };
    },
    [view],
  );

  const zoomAt = useCallback(
    (factor: number, cx = W / 2, cy = H / 2) =>
      setView((v) => {
        const k = Math.min(5, Math.max(0.3, v.k * factor));
        const f = k / v.k;
        return { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
      }),
    [W, H],
  );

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
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const id = Number((e.target as Element).closest("[data-id]")?.getAttribute("data-id") ?? NaN);
    const p = toLocal(e.clientX, e.clientY);
    svgRef.current?.setPointerCapture(e.pointerId);
    const onNode = Number.isFinite(id);
    drag.current = { mode: onNode ? "node" : "pan", id: onNode ? id : undefined, sx: p.sx, sy: p.sy, vx: view.x, vy: view.y, moved: false };
    if (onNode) {
      const n = byId.get(id);
      if (n) {
        n.fx = n.x;
        n.fy = n.y;
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = toLocal(e.clientX, e.clientY);
    if (Math.abs(p.sx - d.sx) + Math.abs(p.sy - d.sy) > 3) d.moved = true;
    if (!d.moved) return;
    svgRef.current?.classList.add("dragging");
    setHover(null);
    if (d.mode === "pan") {
      setView((v) => ({ ...v, x: d.vx + (p.sx - d.sx), y: d.vy + (p.sy - d.sy) }));
    } else if (d.id !== undefined) {
      const n = byId.get(d.id);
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
    if (d.mode === "node" && d.id !== undefined) {
      const n = byId.get(d.id);
      if (n) {
        n.fx = null;
        n.fy = null;
      }
      simRef.current?.alphaTarget(0);
      if (!d.moved) onSelect(selected === d.id ? null : d.id);
    } else if (!d.moved) {
      onSelect(null);
    }
  };

  const shown = nodes.filter((n) => !hidden.has(n.id));
  const shownEdges = edges.filter((e) => !hidden.has((e.source as Node).id) && !hidden.has((e.target as Node).id));

  // Tooltip above the hovered bubble, in stage pixels.
  const tipNode = hover !== null && !hidden.has(hover) ? byId.get(hover) : undefined;
  let tipPos: { left: number; top: number } | null = null;
  if (tipNode && svgRef.current) {
    const rect = svgRef.current.getBoundingClientRect();
    const s = Math.min(rect.width / W, rect.height / H);
    const ox = (rect.width - W * s) / 2;
    const oy = (rect.height - H * s) / 2;
    const left = ox + (view.x + (tipNode.x ?? 0) * view.k) * s;
    const stage = svgRef.current.parentElement?.getBoundingClientRect() ?? rect;
    tipPos = {
      left: rect.left - stage.left + Math.min(rect.width - 110, Math.max(110, left)),
      top: rect.top - stage.top + Math.max(8, oy + (view.y + ((tipNode.y ?? 0) - tipNode.r) * view.k) * s),
    };
  }

  return (
    <>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Bubble map of ${shown.length} traders sized by open positions, with ${model.clusters.length} clusters. The trader list beside it holds the same data.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <radialGradient id="bm-shine" cx="34%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          <g>
            {shownEdges.map((e) => {
              const s = e.source as Node;
              const t = e.target as Node;
              const on = lit?.has(s.id) && lit?.has(t.id);
              return (
                <line
                  key={`${s.id}-${t.id}`}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  style={{ stroke: colourFor(s.b, colourBy === "cluster" ? "cluster" : colourBy, grouped) }}
                  strokeWidth={(on ? 2 : 1.2) / Math.sqrt(view.k)}
                  strokeOpacity={lit ? (on ? 0.95 : 0.06) : 0.5}
                />
              );
            })}
          </g>
          {shown.map((n) => {
            const b = n.b;
            const c = colourFor(b, colourBy, grouped);
            const sel = selected === n.id;
            const font = Math.min(14, Math.max(9, n.r * 0.34));
            return (
              <g
                key={n.id}
                data-id={n.id}
                className={`bm-node${lit && !lit.has(n.id) ? " dim" : ""}`}
                transform={`translate(${n.x},${n.y})`}
                onPointerEnter={(e) => e.pointerType === "mouse" && !drag.current && setHover(n.id)}
                onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
              >
                {sel && <circle r={n.r + 5} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2} />}
                <circle r={n.r} style={{ fill: c, stroke: c }} fillOpacity={0.26} strokeOpacity={0.95} strokeWidth={1.6} />
                <circle r={n.r} fill="url(#bm-shine)" />
                {colourBy !== "band" && (
                  <circle cx={n.r * 0.72} cy={-n.r * 0.72} r={Math.max(3, n.r * 0.13)} style={{ fill: BAND_COLOR[b.t.band], stroke: "var(--well)" }} strokeWidth={1.5} />
                )}
                {n.r >= 19 && (
                  <text className="bm-label" textAnchor="middle" dy={n.r >= 27 ? "-0.2em" : "0.35em"} style={{ fontSize: font }}>
                    {fitName(b.t.name, n.r, font)}
                  </text>
                )}
                {n.r >= 27 && (
                  <text className="bm-share" textAnchor="middle" dy="1.15em" style={{ fontSize: font * 0.82 }}>
                    {fmtShare(b.share)}%
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>

      {tipNode && tipPos && (
        <div className="bm-tip" style={tipPos} aria-hidden="true">
          <b>{tipNode.b.t.name}</b>
          <span>
            {tipNode.b.size} open {tipNode.b.size === 1 ? "position" : "positions"}
            {tipNode.b.side ? `, ${sideWord(tipNode.b.side)}` : ""}. {fmtShare(tipNode.b.share)}% of the map.
          </span>
          <span>
            <i style={{ background: BAND_COLOR[tipNode.b.t.band] }} /> {tipNode.b.t.band}, Audit Score {tipNode.b.t.score.toFixed(1)}
          </span>
          <span className="muted">{grouped && tipNode.b.cluster !== null ? `Cluster ${tipNode.b.cluster}` : "Not in a cluster"}</span>
        </div>
      )}

      <div className="bm-zoom" aria-label="Zoom">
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

      {!hideLegend && (
        <div className="bm-legend" aria-hidden="true">
          <span>Bubble size: open positions</span>
          {colourBy === "cluster" && grouped && <span>Same colour and a line: same assets, same side</span>}
          {colourBy === "band" && (
            <span>
              <i style={{ background: "var(--pass)" }} /> Pass <i style={{ background: "var(--caution)" }} /> Caution <i style={{ background: "var(--fail)" }} /> Fail
            </span>
          )}
          {colourBy === "side" && (
            <span>
              <i style={{ background: "var(--long)" }} /> Long <i style={{ background: "var(--short)" }} /> Short
            </span>
          )}
          {colourBy !== "band" && <span>Corner dot: audit band</span>}
        </div>
      )}
    </>
  );
}

/* ------------------------------ Trader list (right) ------------------------------ */

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
    </svg>
  );
}

function TraderList({
  model,
  colourBy,
  grouped,
  onGrouped,
  hidden,
  onToggle,
  selected,
  onSelect,
  asset,
}: {
  model: Model;
  colourBy: ColourBy;
  grouped: boolean;
  onGrouped: (g: boolean) => void;
  hidden: Set<number>;
  onToggle: (id: number) => void;
  selected: number | null;
  onSelect: (id: number | null) => void;
  asset: MapAsset | null;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = q ? model.bubbles.filter((b) => b.t.name.toLowerCase().includes(q) || (b.t.handle ?? "").toLowerCase().includes(q)) : model.bubbles;
  return (
    <aside className="bm-list" aria-label="Trader list">
      <div className="bm-list-head">
        <h2>Trader list</h2>
        <button type="button" className="bm-group" aria-pressed={!grouped} onClick={() => onGrouped(!grouped)}>
          {grouped ? "Ungroup clusters" : "Group clusters"}
        </button>
      </div>
      <input type="search" className="bm-search" placeholder="Search traders" aria-label="Search the trader list" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p className="bm-list-note">
        Share of {asset ? `the ${asset.symbol} positions` : "all open positions"} held by these traders.
      </p>
      <ol className="bm-rows">
        {rows.map((b) => {
          const id = b.t.traderId;
          const off = hidden.has(id);
          return (
            <li key={id} className={`${off ? "off" : ""}${selected === id ? " on" : ""}`}>
              <button type="button" className="eye" aria-pressed={!off} aria-label={`${off ? "Show" : "Hide"} ${b.t.name} on the map`} onClick={() => onToggle(id)}>
                <EyeIcon off={off} />
              </button>
              <span className="rk">#{b.rank}</span>
              <button type="button" className="who" aria-pressed={selected === id} onClick={() => onSelect(selected === id ? null : id)}>
                <i className="sw" style={{ background: colourFor(b, colourBy, grouped) }} aria-hidden="true" />
                <span className="nm">{b.t.name}</span>
                {b.side && <span className={`side-${b.side} sd`}>{b.side === "flat" ? "both" : b.side}</span>}
              </button>
              <span className="pct">{fmtShare(b.share)}%</span>
            </li>
          );
        })}
        {rows.length === 0 && <li className="none">No trader matches “{query}”.</li>}
      </ol>
    </aside>
  );
}

/* ------------------------------ Selected trader card ------------------------------ */

function TraderCard({
  data,
  model,
  id,
  focus,
  grouped,
  onFocus,
  onClose,
}: {
  data: PositionMapData;
  model: Model;
  id: number;
  focus: number | null;
  grouped: boolean;
  onFocus: (id: number | null) => void;
  onClose: () => void;
}) {
  const b = model.bubbles.find((x) => x.t.traderId === id);
  if (!b) return null;
  const t = b.t;
  const assets = new Map(data.assets.map((a) => [a.id, a]));
  const holdings = data.links.filter((l) => l.traderId === id).sort((x, y) => y.long + y.short - (x.long + x.short));
  const cluster = grouped && b.cluster !== null ? model.clusters.find((k) => k.id === b.cluster) : undefined;
  return (
    <section className="bm-trader" aria-label={`${t.name} details`}>
      <button type="button" className="x" aria-label="Close trader details" onClick={onClose}>
        ×
      </button>
      <div className="who">
        <Avatar name={t.name} url={t.avatarUrl} />
        <div>
          <b>{t.name}</b>
          {t.handle && <span className="handle">@{t.handle}</span>}
        </div>
      </div>
      <p className="bm-score">
        <span className="score" style={{ color: BAND_COLOR[t.band] }}>
          {t.score.toFixed(1)}
        </span>
        <BandBadge band={t.band} />
        <span className="small muted mono">
          #{t.headlineRank} by return, #{t.auditedRank} by trust
        </span>
      </p>
      {cluster ? (
        <p className="small">
          Cluster {cluster.id}: {cluster.members.length} traders with {fmtShare(model.clusterShare.get(cluster.id) ?? 0)}% of the positions. Most shared in the cluster:{" "}
          {cluster.common
            .map((c) => `${c.side} ${assets.get(c.assetId)?.symbol ?? `#${c.assetId}`}`)
            .join(", ")}
          .
        </p>
      ) : (
        <p className="small muted">
          Not in a cluster: no other top trader holds {focus === null ? `${MIN_SHARED_ASSETS} of the same assets` : "this asset"} on the same side.
        </p>
      )}
      <div className="bm-holds" aria-label="Holding now">
        {holdings.map((l) => (
          <button key={l.assetId} type="button" className={`bm-hold${focus === l.assetId ? " on" : ""}`} onClick={() => onFocus(focus === l.assetId ? null : l.assetId)}>
            <span className="mono">{assets.get(l.assetId)?.symbol ?? `#${l.assetId}`}</span>
            <span className={`side-${l.side}`}>{sideWord(l.side)}</span>
          </button>
        ))}
      </div>
      <a className="btn primary" href={`/trader/${t.traderId}?window=${data.window}`}>
        Open audit receipt
      </a>
    </section>
  );
}

/* ------------------------------ Table view ------------------------------ */

function AssetTable({ assets, onSelect }: { assets: MapAsset[]; onSelect: (id: number) => void }) {
  if (!assets.length) return null;
  return (
    <details style={{ marginTop: "1rem" }}>
      <summary className="small" style={{ cursor: "pointer" }}>
        Show every asset as a table ({assets.length} assets)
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
