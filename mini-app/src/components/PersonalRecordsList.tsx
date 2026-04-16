export interface PersonalRecordRow {
  id: string;
  exerciseName: string;
  muscleGroup: string;
  oneRepMaxKg: number;
  isNew: boolean;
}

interface PersonalRecordsListProps {
  records: PersonalRecordRow[];
}

export default function PersonalRecordsList({ records }: PersonalRecordsListProps) {
  if (records.length === 0) {
    return (
      <p className="text-t3 text-sm py-4 text-center" data-testid="pr-empty">
        No PRs yet
      </p>
    );
  }

  return (
    <div data-testid="personal-records-list">
      {records.map((r, i) => (
        <div
          key={r.id}
          className={`flex justify-between items-center px-3.5 py-2.5 ${
            i < records.length - 1 ? 'border-b border-stroke' : ''
          }`}
        >
          <div>
            <div className="text-[13px] font-semibold text-t1">{r.exerciseName}</div>
            <div className="text-[11px] text-t3 capitalize mt-0.5">{r.muscleGroup}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[15px] font-bold font-display text-t1">
              {r.oneRepMaxKg}kg
            </span>
            {r.isNew && (
              <span className="text-[9px] font-semibold text-orange bg-orange-muted px-1.5 py-0.5 rounded" data-testid="new-chip">
                NEW
              </span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
