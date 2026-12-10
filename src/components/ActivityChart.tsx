import { useMemo, useState } from 'react';

/** 90-day daily activity, drawn like a price chart, with a hover crosshair. */
export default function ActivityChart({ daily, color }: { daily: { date: string; count: number }[]; color: string }) {
  const [hi, setHi] = useState<number | null>(null);
  const W = 340;
  const H = 120;
  const pad = { l: 26, r: 6, t: 8, b: 18 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const max = Math.max(1, ...daily.map((d) => d.count));
  const niceMax = max <= 5 ? max : Math.ceil(max / 5) * 5;
  const x = (i: number) => pad.l + (daily.length > 1 ? (i / (daily.length - 1)) * iw : iw / 2);
  const y = (v: number) => pad.t + ih - (v / niceMax) * ih;

  const { line, area, ma } = useMemo(() => {
    const pts = daily.map((d, i) => `${x(i).toFixed(1)},${y(d.count).toFixed(1)}`);
    // 7-day moving average to show direction under the noise.
    const mav = daily.map((_, i) => {
      const s = daily.slice(Math.max(0, i - 6), i + 1);
      return s.reduce((a, b) => a + b.count, 0) / s.length;
    });
    return {
      line: pts.join(' '),
      area: `${x(0)},${pad.t + ih} ${pts.join(' ')} ${x(daily.length - 1)},${pad.t + ih}`,
      ma: mav.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' '),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daily, niceMax]);

  if (!daily.length) return <div className="note">No daily data.</div>;

  const ticks = [0, Math.round(niceMax / 2), niceMax];
  const xTicks = [0, Math.floor((daily.length - 1) / 2), daily.length - 1];
  const total = daily.reduce((a, b) => a + b.count, 0);
  const h = hi !== null ? daily[hi] : null;

  return (
    <div className="chart">
      <div className="chart-head">
        <span className="mono">{h ? `${h.date}: ${h.count} events` : `${total} events over ${daily.length} days`}</span>
        <span className="dim">thin line = 7-day average</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((px - pad.l) / iw) * (daily.length - 1));
          setHi(Math.max(0, Math.min(daily.length - 1, i)));
        }}
        onMouseLeave={() => setHi(null)}
        role="img"
        aria-label={`Daily events, ${daily.length} days, peak ${max}`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid-line" />
            <text x={pad.l - 4} y={y(t) + 3} className="axis-t" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 4} className="axis-t" textAnchor={i === 0 ? 'start' : i === daily.length - 1 ? 'end' : 'middle'}>
            {daily[i].date.slice(5)}
          </text>
        ))}
        <polygon points={area} fill={color} opacity={0.14} />
        <polyline points={line} fill="none" stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
        <polyline points={ma} fill="none" stroke="#e6edf3" strokeWidth={0.8} opacity={0.6} />
        {hi !== null && (
          <g>
            <line x1={x(hi)} x2={x(hi)} y1={pad.t} y2={pad.t + ih} className="crosshair" />
            <circle cx={x(hi)} cy={y(daily[hi].count)} r={2.5} fill={color} />
          </g>
        )}
      </svg>
    </div>
  );
}
