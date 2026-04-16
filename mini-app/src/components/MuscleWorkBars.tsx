export interface MuscleWorkRow {
  muscle: string;
  volumeKg: number;
  sessions: number;
}

interface MuscleWorkBarsProps {
  rows: MuscleWorkRow[];
}

export default function MuscleWorkBars({ rows }: MuscleWorkBarsProps) {
  if (rows.length === 0) {
    return (
      <p className="text-t3 text-sm py-4 text-center" data-testid="muscle-work-empty">
        No work logged in the last 7 days
      </p>
    );
  }

  const maxVol = Math.max(...rows.map((r) => r.volumeKg), 1);

  return (
    <div data-testid="muscle-work-bars">
      <div className="flex justify-end mb-1.5">
        <span className="text-[9px] text-t4">sessions</span>
      </div>
      {rows.map((row, i) => {
        const pct = (row.volumeKg / maxVol) * 100;

        return (
          <div key={i} className="flex items-center gap-2.5 h-7">
            <span className="text-xs text-t1 capitalize w-20 shrink-0">{row.muscle}</span>
            <div className="flex-1 h-1.5 bg-teal-muted rounded-[3px] overflow-hidden">
              <div
                className="h-full bg-teal rounded-[3px] transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[10px] text-t2 font-display w-3 text-right">{row.sessions}</span>
          </div>
        );
      })}
    </div>
  );
}
