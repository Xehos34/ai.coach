import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';

export interface RecentWorkoutRow {
  id: string;
  dayName: string;
  completedAt: string;
  durationMin: number;
  totalVolumeKg: number;
  exerciseCount: number;
  hadPr: boolean;
}

interface RecentWorkoutsListProps {
  sessions: RecentWorkoutRow[];
}

export default function RecentWorkoutsList({ sessions }: RecentWorkoutsListProps) {
  const navigate = useNavigate();

  if (sessions.length === 0) {
    return (
      <p className="text-t3 text-sm py-4 text-center" data-testid="recent-empty">
        No completed workouts yet
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5" data-testid="recent-workouts-list">
      {sessions.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => navigate(`/session/${s.id}`)}
          className="bg-raised rounded-xl px-3.5 py-3 border border-stroke text-left w-full"
          data-testid="recent-workout-card"
        >
          <div className="flex justify-between items-baseline mb-1.5">
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold text-t1">{s.dayName}</span>
              {s.hadPr && (
                <span className="text-[9px] font-semibold text-orange bg-orange-muted px-1.5 py-0.5 rounded" data-testid="pr-chip">
                  PR
                </span>
              )}
            </div>
            <span className="text-[11px] text-t4">
              {formatDate(s.completedAt)}
            </span>
          </div>
          <div className="flex gap-4 text-[11px] text-t3">
            <span>{s.durationMin} min</span>
            <span>{s.exerciseCount} exercises</span>
            <span>{s.totalVolumeKg.toLocaleString()} kg</span>
          </div>
        </button>
      ))}
    </div>
  );
}

function formatDate(isoStr: string): string {
  try {
    return format(parseISO(isoStr), 'MMM d');
  } catch {
    return isoStr;
  }
}
