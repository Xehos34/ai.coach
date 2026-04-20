import type { ProgramWeekRow } from '@/features/dashboard/useProgramWeeks';

interface ConsistencyWeeksProps {
  weeks: ProgramWeekRow[];
  totalWeeks?: number;
}

const formatVolume = (kg: number) => {
  if (kg >= 10000) return `${(kg / 1000).toFixed(0)}k kg`;
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)}k kg`;
  return `${Math.round(kg)} kg`;
};

export default function ConsistencyWeeks({ weeks, totalWeeks }: ConsistencyWeeksProps) {
  const maxWeek = totalWeeks ?? (weeks.length > 0 ? weeks[weeks.length - 1].weekNumber : 0);
  const byNumber = new Map(weeks.map((w) => [w.weekNumber, w]));
  const rows: ProgramWeekRow[] = [];
  for (let i = 1; i <= maxWeek; i++) {
    rows.push(
      byNumber.get(i) ?? {
        weekNumber: i,
        planned: 0,
        completed: 0,
        volumeKg: 0,
        isCurrent: false,
      },
    );
  }

  if (rows.length === 0) {
    return <p className="text-t3 text-sm">No program weeks yet</p>;
  }

  return (
    <div data-testid="consistency-weeks" className="space-y-1.5">
      {rows.map((row) => {
        const plannedTiles = Math.max(row.planned, 3);
        const tiles = Array.from({ length: plannedTiles }, (_, i) => i < row.completed);
        const complete = row.planned > 0 && row.completed >= row.planned;
        return (
          <div
            key={row.weekNumber}
            className={`flex items-center gap-2 px-1.5 py-1 rounded ${
              row.isCurrent ? 'bg-elevated' : ''
            }`}
            data-week={row.weekNumber}
            data-current={row.isCurrent || undefined}
          >
            <span
              className={`text-[10px] font-semibold shrink-0 w-7 ${
                row.isCurrent ? 'text-t1' : 'text-t4'
              }`}
            >
              W{row.weekNumber}
            </span>
            <span
              className={`text-[9px] tabular-nums shrink-0 w-7 text-center ${
                complete ? 'text-teal' : row.isCurrent ? 'text-t2' : 'text-t4'
              }`}
            >
              {row.completed}/{row.planned || '—'}
            </span>
            <div className="flex-1 flex gap-1">
              {tiles.map((filled, i) => (
                <div
                  key={i}
                  className={`h-2 flex-1 rounded-[2px] ${
                    filled
                      ? row.isCurrent
                        ? 'bg-teal'
                        : 'bg-teal-soft'
                      : 'bg-elevated'
                  }`}
                  data-filled={filled || undefined}
                />
              ))}
            </div>
            <span
              className={`text-[10px] tabular-nums shrink-0 w-14 text-right ${
                row.volumeKg > 0
                  ? row.isCurrent
                    ? 'text-t1 font-semibold'
                    : 'text-t2'
                  : 'text-t4'
              }`}
            >
              {row.volumeKg > 0 ? formatVolume(row.volumeKg) : '—'}
            </span>
          </div>
        );
      })}
    </div>
  );
}
