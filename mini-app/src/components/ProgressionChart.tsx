import { useMemo, useState, useRef } from 'react';

interface Point {
  date: string;
  e1rm_kg: number;
  session_id: string;
}

type RangeKey = '1M' | '3M' | '6M' | 'ALL';

const RANGES: { key: RangeKey; label: string; days: number | null }[] = [
  { key: '1M', label: '1M', days: 30 },
  { key: '3M', label: '3M', days: 90 },
  { key: '6M', label: '6M', days: 180 },
  { key: 'ALL', label: 'All', days: null },
];

const W = 320;
const H = 180;
const PAD_T = 16;
const PAD_B = 28;
const PAD_L = 32;
const PAD_R = 12;

function formatDateShort(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function ProgressionChart({ data }: { data: Point[] }) {
  const [range, setRange] = useState<RangeKey>('3M');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const filtered = useMemo(() => {
    if (data.length === 0) return [];
    const days = RANGES.find((r) => r.key === range)?.days;
    if (days == null) return data;
    const cutoff = Date.now() - days * 86_400_000;
    return data.filter((p) => new Date(p.date).getTime() >= cutoff);
  }, [data, range]);

  const chart = useMemo(() => {
    if (filtered.length === 0) return null;
    const values = filtered.map((d) => d.e1rm_kg);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = Math.max(max - min, 1);
    const yMin = Math.max(0, min - range * 0.15);
    const yMax = max + range * 0.15;
    const ySpan = yMax - yMin;

    const xStep = filtered.length === 1 ? 0 : (W - PAD_L - PAD_R) / (filtered.length - 1);
    const toX = (i: number) => PAD_L + i * xStep;
    const toY = (v: number) => H - PAD_B - ((v - yMin) / ySpan) * (H - PAD_T - PAD_B);

    const pts = filtered.map((p, i) => ({
      x: toX(i),
      y: toY(p.e1rm_kg),
      v: p.e1rm_kg,
      d: p.date,
    }));
    const linePath = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${H - PAD_B} L${pts[0].x.toFixed(1)},${H - PAD_B} Z`;

    const yTicks = [yMin, yMin + ySpan / 2, yMax];

    return { pts, linePath, areaPath, yTicks, yMin, yMax };
  }, [filtered]);

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!chart || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scale = rect.width / W;
    const xInSvg = (e.clientX - rect.left) / scale;
    let closest = 0;
    let best = Infinity;
    for (let i = 0; i < chart.pts.length; i++) {
      const d = Math.abs(chart.pts[i].x - xInSvg);
      if (d < best) {
        best = d;
        closest = i;
      }
    }
    setHoverIdx(closest);
  };

  const hoverPoint = hoverIdx != null && chart ? chart.pts[hoverIdx] : null;

  return (
    <div data-testid="progression-chart">
      <div className="flex justify-between items-center mb-2">
        <div className="text-[11px] text-t3">
          {hoverPoint ? (
            <>
              <span className="text-t1 font-semibold tabular-nums">
                {hoverPoint.v}kg
              </span>
              <span className="text-t4"> · {formatDateShort(hoverPoint.d)}</span>
            </>
          ) : filtered.length > 0 ? (
            <>
              {filtered.length} {filtered.length === 1 ? 'session' : 'sessions'}
              <span className="text-t4"> · est 1RM</span>
            </>
          ) : (
            <span className="text-t4">No sessions in range</span>
          )}
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Time range">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              role="tab"
              aria-selected={range === r.key}
              onClick={() => {
                setRange(r.key);
                setHoverIdx(null);
              }}
              className={`text-[10px] font-semibold px-2 py-1 rounded min-h-0 ${
                range === r.key
                  ? 'bg-teal text-white'
                  : 'bg-elevated text-t3 hover:text-t1'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {chart ? (
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          height={H}
          preserveAspectRatio="none"
          onPointerMove={handleMove}
          onPointerLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Estimated 1RM progression chart"
          className="touch-none"
        >
          <defs>
            <linearGradient id="progFill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--teal)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--teal)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Y gridlines + labels */}
          {chart.yTicks.map((v, i) => {
            const y = H - PAD_B - ((v - chart.yMin) / (chart.yMax - chart.yMin)) * (H - PAD_T - PAD_B);
            return (
              <g key={i}>
                <line
                  x1={PAD_L}
                  x2={W - PAD_R}
                  y1={y}
                  y2={y}
                  stroke="var(--stroke)"
                  strokeWidth={1}
                  strokeDasharray={i === 0 ? '' : '2 3'}
                />
                <text
                  x={PAD_L - 4}
                  y={y + 3}
                  textAnchor="end"
                  fontSize={9}
                  fill="var(--t4)"
                  className="tabular-nums"
                >
                  {Math.round(v)}
                </text>
              </g>
            );
          })}

          {/* Area + line */}
          <path d={chart.areaPath} fill="url(#progFill)" />
          <path
            d={chart.linePath}
            fill="none"
            stroke="var(--teal)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* Data dots */}
          {chart.pts.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 4 : 2.5}
              fill="var(--teal)"
              stroke="var(--bg)"
              strokeWidth={hoverIdx === i ? 2 : 1}
            />
          ))}

          {/* Hover crosshair */}
          {hoverPoint && (
            <line
              x1={hoverPoint.x}
              x2={hoverPoint.x}
              y1={PAD_T}
              y2={H - PAD_B}
              stroke="var(--teal)"
              strokeWidth={1}
              strokeDasharray="2 2"
              opacity={0.6}
            />
          )}

          {/* X axis endpoints */}
          {chart.pts.length > 0 && (
            <>
              <text
                x={chart.pts[0].x}
                y={H - 8}
                fontSize={9}
                fill="var(--t4)"
                textAnchor="start"
              >
                {formatDateShort(chart.pts[0].d)}
              </text>
              <text
                x={chart.pts[chart.pts.length - 1].x}
                y={H - 8}
                fontSize={9}
                fill="var(--t4)"
                textAnchor="end"
              >
                {formatDateShort(chart.pts[chart.pts.length - 1].d)}
              </text>
            </>
          )}
        </svg>
      ) : (
        <div className="text-t3 text-sm py-8 text-center">No sessions in range</div>
      )}
    </div>
  );
}
