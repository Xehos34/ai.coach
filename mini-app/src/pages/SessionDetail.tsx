import { useNavigate, useParams } from 'react-router-dom';
import { useSessionDetail } from '@/features/history/useSessionDetail';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { effortFromRpe } from '@/components/ActiveWorkout/effortScale';

export default function SessionDetail() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const { data: session, isLoading } = useSessionDetail(sessionId!);

  if (isLoading || !session) {
    return (
      <div className="p-4">
        <Skeleton className="h-8 w-1/2 mb-4" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="p-4 pb-20">
      <button
        onClick={() => navigate('/history')}
        className="text-base mb-4 text-primary"
        aria-label="back"
      >
        ← History
      </button>
      <h1 className="text-2xl font-bold">
        Week {session.week_number} · Day {session.day_number}: {session.day_name}
      </h1>
      <p className="text-xs text-muted-foreground mb-4">
        {session.completed_at ? new Date(session.completed_at).toLocaleDateString() : ''}
      </p>
      <div className="space-y-4">
        {session.workout_exercises.map((we: any) => (
          <Card key={we.id}>
            <CardContent className="p-3">
              <div className="text-base font-bold">{we.exercise.name}</div>
              <div className="text-xs text-muted-foreground mb-2">
                {we.exercise.muscle_group_primary}
              </div>
              <ul className="text-sm space-y-1">
                {we.workout_sets.map((s: any) => {
                  const effort = effortFromRpe(s.rpe);
                  return (
                    <li key={s.id} className="tabular-nums">
                      Set {s.set_number}: {s.weight_kg}kg × {s.reps}
                      {effort ? ` · ${effort.emoji} ${effort.label}` : ' · —'}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
