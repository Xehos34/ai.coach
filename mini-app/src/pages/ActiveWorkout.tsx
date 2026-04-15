import { useParams, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  disableVerticalSwipes,
  enableVerticalSwipes,
  hapticFeedback,
} from '@telegram-apps/sdk-react';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/lib/useUserId';
import { useSession } from '@/features/session/useSession';
import { useLogSet } from '@/features/session/useLogSet';
import { useRestTimer } from '@/features/session/useRestTimer';
import { useAutoProgression } from '@/features/session/useAutoProgression';
import { useFinishSession } from '@/features/session/useFinishSession';
import { ExerciseCard } from '@/components/ExerciseCard';
import { RestTimerSheet } from '@/components/RestTimerSheet';
import { FinishWorkoutDialog } from '@/components/FinishWorkoutDialog';

export default function ActiveWorkout() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const userId = useUserId();

  const { data: session, isLoading, refetch } = useSession(sessionId!);
  const logSet = useLogSet();
  const finishSession = useFinishSession();
  const rest = useRestTimer(userId);

  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [showFinishDialog, setShowFinishDialog] = useState(false);

  // WKCO protection: block Telegram from closing on vertical swipe
  useEffect(() => {
    if (disableVerticalSwipes.isAvailable()) {
      disableVerticalSwipes();
    }
    return () => {
      if (enableVerticalSwipes.isAvailable()) {
        enableVerticalSwipes();
      }
    };
  }, []); // empty deps — intentional, only run on mount/unmount

  // Realtime: coach swap detection (RESEARCH Pitfall 7)
  useEffect(() => {
    if (!sessionId) return;
    const channel = supabase
      .channel(`ws-${sessionId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'workout_exercises',
          filter: `session_id=eq.${sessionId}`,
        },
        () => {
          refetch();
          if (hapticFeedback.notificationOccurred.isAvailable()) {
            hapticFeedback.notificationOccurred('warning');
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, refetch]);

  // Elapsed timer
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Derive current exercise safely (may be undefined while loading)
  const currentExercise = session?.workout_exercises?.[exerciseIdx];

  // All hooks must be called unconditionally (Rules of Hooks)
  const { data: progression } = useAutoProgression(
    userId,
    currentExercise?.exercise?.id ?? '',
    Number(currentExercise?.target_weight_kg ?? 0)
  );

  const [weight, setWeight] = useState<number>(0);
  const [reps, setReps] = useState<number>(8);

  // Sync weight/reps when session data or progression arrives
  useEffect(() => {
    if (progression?.recommended_kg != null) {
      setWeight(Number(progression.recommended_kg));
    } else if (currentExercise?.target_weight_kg != null) {
      setWeight(Number(currentExercise.target_weight_kg));
    }
  }, [progression?.recommended_kg, currentExercise?.target_weight_kg]);

  useEffect(() => {
    if (currentExercise?.target_reps_min != null) {
      setReps(currentExercise.target_reps_min);
    }
  }, [currentExercise?.target_reps_min]);

  if (isLoading || !session || !currentExercise) {
    return <div className="p-4 text-lg text-t2">Loading session…</div>;
  }

  const setsLogged = currentExercise.workout_sets.filter(
    (s: Record<string, unknown>) => s.completed && !s.skipped
  );
  const nextSetNumber = setsLogged.length + 1;

  const elapsedMin = session.started_at
    ? Math.floor((nowMs - new Date(session.started_at).getTime()) / 60_000)
    : 0;
  const elapsedSec = session.started_at
    ? Math.floor(((nowMs - new Date(session.started_at).getTime()) / 1000) % 60)
    : 0;

  const handleLogSet = (rpe: number) => {
    if (hapticFeedback.impactOccurred.isAvailable()) {
      hapticFeedback.impactOccurred('medium');
    }
    logSet.mutate(
      {
        sessionId: sessionId!,
        workoutExerciseId: currentExercise.id,
        userId,
        setNumber: nextSetNumber,
        weightKg: weight,
        reps,
        rpe,
        restSeconds: currentExercise.rest_seconds ?? 90,
      },
      {
        onSuccess: () => {
          // Advance to next exercise when all planned sets done
          if (
            nextSetNumber >= currentExercise.target_sets &&
            exerciseIdx < session.workout_exercises.length - 1
          ) {
            setExerciseIdx(exerciseIdx + 1);
          }
        },
      }
    );
  };

  const totalSets = session.workout_exercises.reduce(
    (acc: number, we: Record<string, unknown>) =>
      acc +
      (we.workout_sets as Record<string, unknown>[]).filter(
        (s) => s.completed
      ).length,
    0
  );

  return (
    <div className="flex flex-col min-h-screen pb-20">
      <header className="sticky top-0 z-10 bg-bg border-b border-stroke p-4 flex items-center justify-between">
        <div className="text-lg font-bold text-t1">
          Exercise <span className="font-display">{exerciseIdx + 1}</span> /{' '}
          <span className="font-display">{session.workout_exercises.length}</span>
        </div>
        <div className="text-lg tabular-nums font-display text-t1">
          {elapsedMin}:{elapsedSec.toString().padStart(2, '0')}
        </div>
      </header>

      <main className="flex-1 p-4">
        <ExerciseCard
          exercise={currentExercise}
          weight={weight}
          reps={reps}
          onWeightChange={setWeight}
          onRepsChange={setReps}
          onLogSet={handleLogSet}
          disabled={logSet.isPending}
        />
      </main>

      <footer className="fixed bottom-16 left-0 right-0 p-4 bg-bg border-t border-stroke">
        <button
          type="button"
          onClick={() => setShowFinishDialog(true)}
          className="w-full min-h-14 rounded-lg bg-teal text-[color:var(--primary-foreground)] text-xl font-bold"
        >
          Finish workout
        </button>
      </footer>

      <RestTimerSheet
        open={!!rest.timer}
        remainingSeconds={rest.remainingSeconds}
        onSkip={() => rest.timer && rest.skip.mutate(rest.timer.id)}
        onExtend={() =>
          rest.timer &&
          rest.extend.mutate({
            timerId: rest.timer.id,
            seconds: 30,
            currentExpiresAt: rest.timer.expires_at,
          })
        }
      />

      <FinishWorkoutDialog
        open={showFinishDialog}
        setCount={totalSets}
        elapsedMinutes={elapsedMin}
        onCancel={() => setShowFinishDialog(false)}
        onConfirm={() => {
          finishSession.mutate(sessionId!, {
            onSuccess: (result) => {
              if (hapticFeedback.notificationOccurred.isAvailable()) {
                hapticFeedback.notificationOccurred('success');
              }
              if (result.new_prs_count > 0) {
                navigate('/history', {
                  state: { justFinished: sessionId, prs: result.new_pr_exercise_ids },
                });
              } else {
                navigate('/history', { state: { justFinished: sessionId } });
              }
            },
          });
        }}
      />
    </div>
  );
}
