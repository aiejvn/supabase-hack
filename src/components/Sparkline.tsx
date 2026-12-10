/** Tiny inline sparkline (SVG). */
export default function Sparkline({ values, color, width = 64, height = 18 }: { values: number[]; color: string; width?: number; height?: number }) {
  if (!values.length) return <svg width={width} height={height} aria-hidden />;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(height - 1 - (v / max) * (height - 3)).toFixed(1)}`);
  const area = `0,${height} ${pts.join(' ')} ${width},${height}`;
  return (
    <svg width={width} height={height} className="spark" aria-hidden>
      <polygon points={area} fill={color} opacity={0.15} />
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth={1.2} strokeLinejoin="round" />
    </svg>
  );
}
