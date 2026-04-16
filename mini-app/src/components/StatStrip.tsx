interface StatStripProps {
  workouts: number;
  volumeKg: number;
  prs: number;
}

function formatVolume(kg: number): string {
  if (kg >= 1000) return `${Math.round(kg / 1000).toLocaleString()}k`;
  return kg.toLocaleString();
}

export default function StatStrip({ workouts, volumeKg, prs }: StatStripProps) {
  const stats = [
    { value: workouts, unit: 'sessions', sub: 'this week', align: 'text-left' as const },
    { value: formatVolume(volumeKg), unit: 'kg', sub: 'volume', align: 'text-center' as const },
    { value: prs, unit: 'PRs', sub: 'this week', align: 'text-right' as const },
  ];

  return (
    <div className="flex justify-between px-1" data-testid="stat-strip">
      {stats.map((s, i) => (
        <div key={i} className={s.align}>
          <div className={`flex items-baseline gap-1 ${
            i === 1 ? 'justify-center' : i === 2 ? 'justify-end' : 'justify-start'
          }`}>
            <span className="text-xl font-extrabold font-display text-teal">
              {s.value}
            </span>
            <span className="text-xs text-t4 font-medium">{s.unit}</span>
          </div>
          <span className="text-[10px] text-t4">{s.sub}</span>
        </div>
      ))}
    </div>
  );
}
