import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type MouseEvent as RMouseEvent } from 'react';
import { geoEquirectangular, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryCollection } from 'topojson-specification';
import { BY_ISO } from '../../shared/countries.js';
import type { Branch, Event, MapCountry, MapLink, MapResponse } from '../types';
import { BRANCH_COLOR, BRANCH_LABEL, BRANCHES, TREND_ARROW, fmtNum, hash01, typeLabel } from '../util';
import type { Layers } from './LeftRail';

const W = 960;
const H = 480;
const PULSE_N = 20;

interface Props {
  data: MapResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  events: Event[];
  links: MapLink[];
  latestId: string | null;
  layers: Layers;
  crewBranch: Record<string, Branch>;
  selectedCountry: string | null;
  crewFocus: string | null;
  onClearFocus: () => void;
  onOpenCountry: (iso2: string) => void;
  onOpenCrew: (id: string) => void;
  replay: { revealed: number; total: number };
}

type Shape = Feature<Geometry, { name?: string }>;

/** Heat ramp over satellite imagery: warm gold glow, opacity rises with heat. Red stays reserved for victim signals. */
function heatColor(t: number): string {
  const a = [255, 214, 120];
  const b = [255, 140, 0];
  const g = Math.pow(Math.max(0, Math.min(1, t)), 0.7);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * g));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export default function WorldMap(p: Props) {
  const [shapes, setShapes] = useState<Shape[] | null>(null);
  const [geoErr, setGeoErr] = useState<string | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number; iso2: string; name: string } | null>(null);
  const [zoom, setZoom] = useState({ k: 1, x: 0, y: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ sx: number; sy: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  // world-atlas is ~100 KB; load it as a separate chunk.
  useEffect(() => {
    let alive = true;
    import('world-atlas/countries-110m.json')
      .then((m) => {
        const topo = (m.default ?? m) as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
        const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry, { name?: string }>;
        if (alive) setShapes(fc.features.filter((f) => f.properties?.name !== 'Antarctica'));
      })
      .catch(() => alive && setGeoErr('Could not load the world outline.'));
    return () => {
      alive = false;
    };
  }, []);

  // Equirectangular so the NASA Blue Marble satellite mosaic (EPSG:4326) lines up exactly.
  const projection = useMemo(() => geoEquirectangular().fitExtent([[0, 0], [W, H]], { type: 'Sphere' }), []);
  const path = useMemo(() => geoPath(projection), [projection]);
  const sphere = useMemo(() => path({ type: 'Sphere' }) ?? '', [path]);
  const graticule = useMemo(() => path(geoGraticule10()) ?? '', [path]);
  const shapePaths = useMemo(() => (shapes ?? []).map((f) => ({ id: f.id === undefined ? '' : String(f.id).padStart(3, '0'), name: f.properties?.name ?? '', d: path(f) ?? '' })), [shapes, path]);

  const byNum = useMemo(() => {
    const m: Record<string, MapCountry> = {};
    for (const c of p.data?.countries ?? []) m[String(c.num).padStart(3, '0')] = c;
    return m;
  }, [p.data]);
  const byIso = useMemo(() => {
    const m: Record<string, MapCountry> = {};
    for (const c of p.data?.countries ?? []) m[c.iso2] = c;
    return m;
  }, [p.data]);

  const centroid = (iso2: string): [number, number] | null => {
    const c = byIso[iso2] ?? BY_ISO[iso2];
    if (!c) return null;
    return projection([c.lon, c.lat]) as [number, number] | null;
  };

  const dots = useMemo(() => {
    return p.events
      .map((e, i) => {
        const c = BY_ISO[e.country] ?? byIso[e.country];
        if (!c) return null;
        const xy = projection([c.lon, c.lat]);
        if (!xy) return null;
        const spread = 5 + Math.min(16, Math.sqrt((BY_ISO[e.country]?.weight ?? 1)) * 3.2);
        const a = hash01(e.id, 1) * Math.PI * 2;
        const r = Math.sqrt(hash01(e.id, 2)) * spread;
        return { e, x: xy[0] + Math.cos(a) * r, y: xy[1] + Math.sin(a) * r * 0.8, i };
      })
      .filter((d): d is NonNullable<typeof d> => d !== null);
  }, [p.events, projection, byIso]);

  const maxLink = useMemo(() => Math.max(1, ...p.links.map((l) => l.weight)), [p.links]);
  const maxVictim = useMemo(() => Math.max(1, ...(p.data?.countries ?? []).map((c) => c.victim_signals)), [p.data]);

  // Wheel zoom (non-passive so we can prevent page scroll).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const pt = toSvg(svg, ev.clientX, ev.clientY);
      setZoom((z) => zoomAt(z, pt, ev.deltaY < 0 ? 1.25 : 0.8));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (ev: RPointerEvent<SVGSVGElement>) => {
    if (ev.button !== 0) return;
    drag.current = { sx: ev.clientX, sy: ev.clientY, x: zoom.x, y: zoom.y, moved: false };
  };
  const onPointerMove = (ev: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (d && svgRef.current) {
      const dx = ev.clientX - d.sx;
      const dy = ev.clientY - d.sy;
      if (!d.moved && Math.hypot(dx, dy) > 4) {
        d.moved = true;
        svgRef.current.setPointerCapture(ev.pointerId);
      }
      if (d.moved) {
        const s = svgScale(svgRef.current);
        setZoom((z) => clampZoom({ k: z.k, x: d.x + dx * s, y: d.y + dy * s }));
        setHover(null);
      }
    }
  };
  const onPointerUp = (ev: RPointerEvent<SVGSVGElement>) => {
    if (drag.current?.moved) {
      suppressClick.current = true;
      setTimeout(() => (suppressClick.current = false), 0);
      svgRef.current?.releasePointerCapture(ev.pointerId);
    }
    drag.current = null;
  };

  const moveHover = (ev: RMouseEvent, iso2: string, name: string) => {
    if (drag.current?.moved) return;
    const r = wrapRef.current?.getBoundingClientRect();
    if (!r) return;
    setHover({ x: ev.clientX - r.left, y: ev.clientY - r.top, iso2, name });
  };

  // Camera: fly to the selected country, back out when cleared.
  useEffect(() => {
    if (!p.selectedCountry) return;
    const c = BY_ISO[p.selectedCountry];
    if (!c) return;
    const xy = projection([c.lon, c.lat]);
    if (!xy) return;
    const k = 3;
    setZoom(clampZoom({ k, x: W / 2 - xy[0] * k, y: H / 2 - xy[1] * k }));
  }, [p.selectedCountry, projection]);

  const hc = hover ? byIso[hover.iso2] : null;
  const k = zoom.k;

  return (
    <section className="map-wrap" ref={wrapRef} aria-label="World map of activity">
      <svg
        ref={svgRef}
        className="map"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label="Map: countries shaded by activity, dots for events"
      >
        <defs>
          <clipPath id="sphere-clip">
            <path d={sphere} />
          </clipPath>
        </defs>
        <g className="camera" style={{ transform: `translate(${zoom.x}px,${zoom.y}px) scale(${k})` }}>
          <path d={sphere} className="sphere" />
          <image href="/earth.jpg" x={0} y={0} width={W} height={H} preserveAspectRatio="none" className="earth" />
          <path d={graticule} className="graticule" clipPath="url(#sphere-clip)" />
          <g className="countries">
            {shapePaths.map((s, i) => {
              const c = byNum[s.id];
              const fill = c && p.layers.heat && c.events > 0 ? heatColor(c.heat) : undefined;
              const fillOpacity = fill ? 0.25 + 0.5 * c!.heat : undefined;
              return (
                <path
                  key={s.id || `x${i}`}
                  d={s.d}
                  className={`land ${c ? 'tracked' : ''} ${c && p.selectedCountry === c.iso2 ? 'sel' : ''}`}
                  style={fill ? { fill, fillOpacity } : undefined}
                  onMouseMove={c ? (ev) => moveHover(ev, c.iso2, c.name) : undefined}
                  onMouseLeave={() => setHover(null)}
                  onClick={c ? () => !suppressClick.current && p.onOpenCountry(c.iso2) : undefined}
                >
                  {!c && <title>{s.name}: no data in this mock set</title>}
                </path>
              );
            })}
          </g>

          {p.layers.links && (
            <g className="links">
              {p.links.map((l, i) => {
                const a = centroid(l.from);
                const b = centroid(l.to);
                if (!a || !b) return null;
                const mx = (a[0] + b[0]) / 2;
                const my = (a[1] + b[1]) / 2;
                const dx = b[0] - a[0];
                const dy = b[1] - a[1];
                const bend = 0.22;
                const cx = mx - dy * bend;
                const cy = my + dx * bend - Math.hypot(dx, dy) * 0.08;
                const br = p.crewBranch[l.crew_id];
                return (
                  <path
                    key={`${l.from}-${l.to}-${l.crew_id}-${i}`}
                    d={`M${a[0]},${a[1]} Q${cx},${cy} ${b[0]},${b[1]}`}
                    className="link"
                    stroke={br ? BRANCH_COLOR[br] : '#9aa7b5'}
                    strokeWidth={(0.6 + (2.6 * l.weight) / maxLink) / Math.sqrt(k)}
                    onClick={() => p.onOpenCrew(l.crew_id)}
                  >
                    <title>{`${l.crew_name}: active in both ${l.from} and ${l.to} (strength ${l.weight}). Click to open crew.`}</title>
                  </path>
                );
              })}
            </g>
          )}

          {p.layers.victims && (
            <g className="victims">
              {(p.data?.countries ?? [])
                .filter((c) => c.victim_signals > 0)
                .map((c) => {
                  const xy = projection([c.lon, c.lat]);
                  if (!xy) return null;
                  const r = (3 + 16 * Math.sqrt(c.victim_signals / maxVictim)) / Math.sqrt(k);
                  return (
                    <circle key={c.iso2} cx={xy[0]} cy={xy[1]} r={r} className="victim" onClick={() => p.onOpenCountry(c.iso2)}>
                      <title>{`${c.name}: ${c.victim_signals} victim signals (reports of harm to people) in this window`}</title>
                    </circle>
                  );
                })}
            </g>
          )}

          {p.layers.events && (
            <g className="events">
              {[...dots].reverse().map((d) => {
                const br = p.crewBranch[d.e.crew_id];
                const color = br ? BRANCH_COLOR[br] : '#cfd8e3';
                const pulse = d.i < PULSE_N;
                const r = (pulse ? 2.6 : 1.8) / Math.sqrt(k);
                return (
                  <g key={d.e.id} className={d.e.id === p.latestId ? 'pop' : undefined} onClick={() => p.onOpenCrew(d.e.crew_id)}>
                    {pulse && <circle cx={d.x} cy={d.y} r={r} className="pulse" stroke={color} />}
                    <circle cx={d.x} cy={d.y} r={r} fill={color} className="ev-dot" opacity={pulse ? 1 : 0.55}>
                      <title>{`${d.e.crew_name} · ${typeLabel(d.e.type)} · ${d.e.country}\n${d.e.summary}`}</title>
                    </circle>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      </svg>

      {hover && hc && (
        <div className="map-tip" style={{ left: Math.min(hover.x + 14, (wrapRef.current?.clientWidth ?? 9999) - 230), top: hover.y + 14 }}>
          <div className="tip-title">{hc.name}</div>
          <div className="tip-row">
            <span className="mono">{fmtNum(hc.events)}</span> events in window
          </div>
          <div className="tip-row">
            <span className={`trend trend-${hc.trend}`}>{TREND_ARROW[hc.trend]} {hc.trend}</span> vs previous period
          </div>
          {hc.top_crews[0] && (
            <div className="tip-row">
              Top crew: <b>{hc.top_crews[0].name}</b> ({hc.top_crews[0].count})
            </div>
          )}
          {p.layers.victims && hc.victim_signals > 0 && (
            <div className="tip-row victim-text">{hc.victim_signals} victim signals</div>
          )}
          <div className="tip-hint">Click for details</div>
        </div>
      )}

      <div className="map-status">
        {p.crewFocus && (
          <button className="focus-pill" onClick={p.onClearFocus} title="Show all crews again">
            Showing one crew: {p.crewFocus} ✕
          </button>
        )}
        {p.data && p.replay.total > 0 && (
          <span className="live-pill" title="The newest events are replayed onto the map one by one so you can see where activity lands.">
            {p.replay.revealed < p.replay.total ? (
              <>
                <span className="live-dot" /> REPLAYING LATEST {p.replay.revealed}/{p.replay.total}
              </>
            ) : (
              <>
                <span className="live-dot steady" /> CAUGHT UP
              </>
            )}
          </span>
        )}
      </div>

      <div className="zoom-ctl">
        <button onClick={() => setZoom((z) => zoomAt(z, [W / 2, H / 2], 1.4))} aria-label="Zoom in">+</button>
        <button onClick={() => setZoom((z) => zoomAt(z, [W / 2, H / 2], 1 / 1.4))} aria-label="Zoom out">−</button>
        <button onClick={() => setZoom({ k: 1, x: 0, y: 0 })} aria-label="Reset view" title="Reset view">⟲</button>
      </div>

      <Legend layers={p.layers} />

      {(p.loading && !p.data) || (!shapes && !geoErr) ? <div className="map-overlay">Loading map…</div> : null}
      {p.error && (
        <div className="map-overlay err">
          <div>Could not load map data: {p.error}</div>
          <button className="btn" onClick={p.onRetry}>Retry</button>
        </div>
      )}
      {geoErr && <div className="map-overlay err">{geoErr}</div>}
    </section>
  );
}

function Legend({ layers }: { layers: Layers }) {
  return (
    <div className="legend" aria-label="Map legend">
      <div className="lg-row">
        <span className="lg-label">Activity</span>
        <span className="lg-ramp" style={{ background: `linear-gradient(90deg, ${heatColor(0.02)}, ${heatColor(0.5)}, ${heatColor(1)})` }} />
        <span className="lg-ends">low → high</span>
      </div>
      {BRANCHES.map((b) => (
        <div className="lg-row" key={b}>
          <span className="dot" style={{ background: BRANCH_COLOR[b] }} />
          {BRANCH_LABEL[b]}
        </div>
      ))}
      <div className={`lg-row ${layers.links ? '' : 'off'}`}>
        <span className="lg-arc" /> Same crew in both places
      </div>
      <div className={`lg-row ${layers.victims ? '' : 'off'}`}>
        <span className="lg-victim" /> Victim signals (red = harm to people)
      </div>
      <div className="lg-row dim">Pulsing dots = newest {PULSE_N}</div>
    </div>
  );
}

function toSvg(svg: SVGSVGElement, cx: number, cy: number): [number, number] {
  const m = svg.getScreenCTM();
  if (!m) return [W / 2, H / 2];
  const pt = new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return [pt.x, pt.y];
}

function svgScale(svg: SVGSVGElement): number {
  const m = svg.getScreenCTM();
  return m ? 1 / m.a : 1;
}

function clampZoom(z: { k: number; x: number; y: number }) {
  const k = Math.max(1, Math.min(8, z.k));
  const minX = W - W * k;
  const minY = H - H * k;
  return { k, x: Math.min(0, Math.max(minX, z.x)), y: Math.min(0, Math.max(minY, z.y)) };
}

function zoomAt(z: { k: number; x: number; y: number }, pt: [number, number], f: number) {
  const k = Math.max(1, Math.min(8, z.k * f));
  const r = k / z.k;
  return clampZoom({ k, x: pt[0] - (pt[0] - z.x) * r, y: pt[1] - (pt[1] - z.y) * r });
}
