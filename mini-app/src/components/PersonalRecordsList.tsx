import { useState } from 'react';
import { ChevronRight } from 'lucide-react';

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

const GROUP_ORDER = [
  'chest',
  'back',
  'shoulders',
  'quads',
  'hamstrings',
  'glutes',
  'biceps',
  'triceps',
  'calves',
  'core',
];

const titleCase = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export default function PersonalRecordsList({ records }: PersonalRecordsListProps) {
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  if (records.length === 0) {
    return (
      <p className="text-t3 text-sm py-4 text-center" data-testid="pr-empty">
        No PRs yet
      </p>
    );
  }

  const groups = new Map<string, PersonalRecordRow[]>();
  for (const r of records) {
    const key = r.muscleGroup || 'other';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const sortedKeys = [...groups.keys()].sort((a, b) => {
    const ai = GROUP_ORDER.indexOf(a);
    const bi = GROUP_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return (
    <div data-testid="personal-records-list">
      {sortedKeys.map((key, idx) => {
        const rows = groups.get(key)!;
        const isOpen = openGroup === key;
        const topPr = rows[0];
        const newCount = rows.filter((r) => r.isNew).length;
        return (
          <div
            key={key}
            className={idx < sortedKeys.length - 1 ? 'border-b border-stroke' : ''}
          >
            <button
              type="button"
              className="w-full flex justify-between items-center px-3.5 py-2.5 bg-transparent"
              onClick={() => setOpenGroup(isOpen ? null : key)}
              data-group={key}
              data-open={isOpen || undefined}
              aria-expanded={isOpen}
            >
              <div className="flex items-center gap-2">
                <ChevronRight
                  className={`h-3.5 w-3.5 text-t3 transition-transform ${isOpen ? 'rotate-90' : ''}`}
                  strokeWidth={2}
                />
                <span className="text-[13px] font-semibold text-t1 capitalize">
                  {titleCase(key)}
                </span>
                <span className="text-[10px] text-t4">
                  {rows.length} {rows.length === 1 ? 'exercise' : 'exercises'}
                </span>
                {newCount > 0 && (
                  <span className="text-[9px] font-semibold text-orange bg-orange-muted px-1.5 py-0.5 rounded">
                    {newCount} NEW
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-t3 tabular-nums">top</span>
                <span className="text-[15px] font-bold font-display text-t1 tabular-nums">
                  {topPr.oneRepMaxKg}kg
                </span>
              </div>
            </button>
            {isOpen && (
              <div className="pb-2 pl-8 pr-3.5">
                {rows.map((r, i) => (
                  <div
                    key={r.id}
                    className={`flex justify-between items-center py-1.5 ${
                      i < rows.length - 1 ? 'border-b border-stroke/50' : ''
                    }`}
                  >
                    <span className="text-[12px] text-t2">{r.exerciseName}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[13px] font-semibold text-t1 tabular-nums">
                        {r.oneRepMaxKg}kg
                      </span>
                      {r.isNew && (
                        <span
                          className="text-[9px] font-semibold text-orange bg-orange-muted px-1.5 py-0.5 rounded"
                          data-testid="new-chip"
                        >
                          NEW
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
