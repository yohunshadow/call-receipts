export function Sparkline({ values }: { values?: number[] }) {
  const pts = values?.filter((n) => Number.isFinite(n)) ?? [];
  if (pts.length < 2) return <span className="spark" />;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;
  const d = pts
    .map((v, i) => {
      const x = (i / (pts.length - 1)) * 110;
      const y = 28 - ((v - min) / span) * 24;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
  const up = pts[pts.length - 1] >= pts[0];
  return (
    <svg className="spark" viewBox="0 0 110 32" aria-hidden>
      <path d={d} fill="none" stroke={up ? "#22d39a" : "#ff8aa0"} strokeWidth="1.8" />
    </svg>
  );
}
