interface Point {
  date: string;
  e1rm_kg: number;
}

const W = 320;
const H = 96;
const PAD = 8;

export default function PersonalHistorySparklineInner({ data }: { data: Point[] }) {
  if (data.length === 0) return null;

  const values = data.map((d) => d.e1rm_kg);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const yMin = min - range * 0.15;
  const yMax = max + range * 0.15;
  const ySpan = yMax - yMin;

  const xStep = data.length === 1 ? 0 : (W - PAD * 2) / (data.length - 1);
  const toX = (i: number) => PAD + i * xStep;
  const toY = (v: number) => H - PAD - ((v - yMin) / ySpan) * (H - PAD * 2);

  const points = data.map((p, i) => ({ x: toX(i), y: toY(p.e1rm_kg), v: p.e1rm_kg, d: p.date }));
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath = `${path} L${toX(points.length - 1).toFixed(1)},${H - PAD} L${toX(0).toFixed(1)},${H - PAD} Z`;

  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height={H}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Estimated 1RM history, ${data.length} points`}
      data-testid="history-sparkline-svg"
    >
      <defs>
        <linearGradient id="sparkFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.25" />
          <stop offset="100%" stopColor="var(--teal)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill="url(#sparkFill)" />
      <path
        d={path}
        fill="none"
        stroke="var(--teal)"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={last.x} cy={last.y} r={3} fill="var(--teal)" />
    </svg>
  );
}
