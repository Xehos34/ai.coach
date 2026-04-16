export interface HeatmapCell {
  day: string;
  hasSession: boolean;
}

interface ConsistencyHeatmapProps {
  cells: HeatmapCell[]; // 28 cells, oldest first
}

const ROW_LABELS = ['W-3', 'W-2', 'W-1', 'This'];

export default function ConsistencyHeatmap({ cells }: ConsistencyHeatmapProps) {
  // Split into 4 rows of 7
  const rows: HeatmapCell[][] = [];
  for (let i = 0; i < 4; i++) {
    rows.push(cells.slice(i * 7, (i + 1) * 7));
  }

  const isCurrentWeek = (rowIdx: number) => rowIdx === 3;

  return (
    <div data-testid="consistency-heatmap">
      {rows.map((row, ri) => (
        <div key={ri} className="flex items-center gap-1 mb-1" data-row={ri}>
          <span className="text-[9px] text-t4 w-7 shrink-0">{ROW_LABELS[ri]}</span>
          <div className="flex-1 grid grid-cols-7 gap-1">
            {row.map((cell, ci) => {
              let dotClass = 'bg-elevated';
              if (cell.hasSession) {
                dotClass = isCurrentWeek(ri) ? 'bg-teal' : 'bg-teal-soft';
              }
              return (
                <div
                  key={ci}
                  className={`aspect-square rounded-[4px] ${dotClass}`}
                  data-has-session={cell.hasSession || undefined}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
