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
import { useFinishSession } from '@/features/session/useFinishSession';
import { useSessionUiStore } from '@/features/session/sessionStore';
import { getRestSeconds } from '@/features/session/restTierLookup';
import { FinishWorkoutDialog } from '@/components/FinishWorkoutDialog';
import { TabBar } from '@/components/ActiveWorkout/TabBar';
import { LogTab } from '@/components/ActiveWorkout/LogTab';
import { CoachTab } from '@/components/ActiveWorkout/CoachTab';

export default function ActiveWorkout() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const userId = useUserId();

  const { data: session, isLoading, refetch } = useSession(sessionId!);
  const logSet = useLogSet();
  const finishSession = useFinishSession();
  const rest = useRestTimer(userId);

  const activeTab = useSessionUiStore((s) => s.activeTab);
  const setActiveTab = useSessionUiStore((s) => s.setActiveTab);

  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [timerPaused, setTimerPaused] = useState(false);

  // Track totalSeconds for the timer preset highlighting
  const [timerTotalSeconds, setTimerTotalSeconds] = useState(120);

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
  }, []);

  // Realtime: coach swap detection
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

  if (isLoading || !session) {
    return <div className="p-4 text-lg text-t2">Loading session...</div>;
  }

  const elapsedMin = session.started_at
    ? Math.floor((nowMs - new Date(session.started_at as string).getTime()) / 60_000)
    : 0;
  const elapsedSec = session.started_at
    ? Math.floor(
        ((nowMs - new Date(session.started_at as string).getTime()) / 1000) % 60
      )
    : 0;

  // Progress computation
  // GAP 7 ROOT CAUSE DIAGNOSIS: useLogSet.ts has a correct optimistic update (onMutate adds
  // the set with completed:true to ['session', sessionId] cache) AND onSettled invalidates
  // the query. In production, invalidation triggers a refetch that returns the new set.
  // In E2E probes, the mock fixture returns workout_sets:[] on refetch, wiping optimistic data —
  // this is a mock limitation, not a product bug. The optimistic update path IS correct.
  // If T16 still fails post-fix, the issue is the e2e mock not returning the new set on refetch.
  const doneSets = (session.workout_exercises as Array<{ workout_sets: Array<{ completed: boolean }> }>).reduce(
    (acc, we) =>
      acc + we.workout_sets.filter((s) => s.completed).length,
    0
  );
  const totalSets = (session.workout_exercises as Array<{ target_sets: number; workout_sets: Array<unknown> }>).reduce(
    (acc, we) => acc + Math.max(we.target_sets, we.workout_sets.length),
    0
  );
  const progressPct = totalSets > 0 ? (doneSets / totalSets) * 100 : 0;

  // Session name from program name or fallback
  const sessionName = (session.name as string) || (session.session_name as string) || 'Workout';

  // Find next set info for the timer preview
  const findNextSet = () => {
    for (const we of session.workout_exercises as Array<{
      exercise: { name: string };
      workout_sets: Array<{ completed: boolean; skipped: boolean }>;
      target_sets: number;
      target_reps_min: number | null;
      target_weight_kg: number | null;
    }>) {
      const doneCount = we.workout_sets.filter((s) => s.completed && !s.skipped).length;
      if (doneCount < we.target_sets) {
        return {
          name: we.exercise.name,
          setNumber: doneCount + 1,
          targetReps: we.target_reps_min ?? 8,
          targetWeight: we.target_weight_kg ?? 0,
        };
      }
    }
    return {
      name: 'Done!',
      setNumber: 0,
      targetReps: 0,
      targetWeight: 0,
    };
  };
  const nextSet = findNextSet();

  // Find current exercise for coach context (first with incomplete sets)
  const currentExercise = (session.workout_exercises as Array<{
    id: string;
    target_sets: number;
    exercise: { name: string };
    workout_sets: Array<{
      completed: boolean;
      skipped: boolean;
      weight_kg: number | null;
      reps: number | null;
      rpe: number | null;
    }>;
  }>).find((we) => {
    const doneCount = we.workout_sets.filter((s) => s.completed && !s.skipped).length;
    return doneCount < we.target_sets;
  }) ?? null;

  const handleLogSet = (params: {
    sessionId: string;
    workoutExerciseId: string;
    userId: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number;
    restSeconds: number;
  }) => {
    if (hapticFeedback.impactOccurred.isAvailable()) {
      hapticFeedback.impactOccurred('medium');
    }

    // Find the exercise to determine science-based rest duration
    const we = (session.workout_exercises as Array<{
      id: string;
      exercise: {
        category?: string;
        movement_pattern?: string | null;
        muscle_group_primary: string;
        equipment_required?: string[] | null;
      };
    }>).find((e) => e.id === params.workoutExerciseId);

    const restSec = we
      ? getRestSeconds(we.exercise)
      : params.restSeconds;

    logSet.mutate({
      ...params,
      restSeconds: restSec,
    });
  };

  const handleRestStart = (seconds: number) => {
    setTimerTotalSeconds(seconds);
    // Timer tab removed (Gap 3c/4) — inline rest countdown handles this in ExerciseCardV2
    // setActiveTab('timer') is now a no-op; keep seconds for future use
    void seconds;
  };

  const handlePreset = (seconds: number) => {
    setTimerTotalSeconds(seconds);
    // The actual timer is managed by the DB rest_timers table via useRestTimer.
    // Presets would extend/reset the timer.
    if (rest.timer) {
      rest.extend.mutate({
        timerId: rest.timer.id,
        seconds: seconds - rest.remainingSeconds,
        currentExpiresAt: rest.timer.expires_at,
      });
    }
  };

  const handleSkipTimer = () => {
    if (rest.timer) {
      rest.skip.mutate(rest.timer.id);
    }
    setActiveTab('log');
  };

  return (
    <div className="flex flex-col min-h-screen pb-20">
      {/* Header: z-40 to stay above TabBar (z-30) when exercise cards scroll under both */}
      <header className="sticky top-0 z-40 bg-bg border-b border-stroke px-4 pt-3 pb-2.5">
        <div className="flex justify-between items-center mb-2">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="text-t3"
              aria-label="Back"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
            </button>
            <div>
              <h1 className="text-base font-bold font-display">{sessionName}</h1>
              <span className="text-[11px] text-t3">
                {elapsedMin}:{elapsedSec.toString().padStart(2, '0')} elapsed
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFinishDialog(true)}
            className="bg-red-muted border border-red/20 rounded-lg px-3.5 py-1 text-[11px] font-semibold text-red"
          >
            Finish
          </button>
        </div>

        {/* Progress bar */}
        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-[3px] bg-stroke rounded-full overflow-hidden">
            <div
              className="h-full bg-teal rounded-full transition-all duration-400 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <span className="text-[11px] text-t3 font-medium flex-shrink-0">
            {doneSets}/{totalSets}
          </span>
        </div>
      </header>

      {/* Tab bar */}
      <TabBar active={activeTab} onChange={setActiveTab} />

      {/* Tab content - display:none pattern to preserve state */}
      <div className="px-3.5 pt-3 pb-20">
        <div style={{ display: activeTab === 'log' ? 'block' : 'none' }}>
          <LogTab
            session={session as { id: string; workout_exercises: never[] }}
            userId={userId}
            onLogSet={handleLogSet}
            onRestStart={handleRestStart}
          />
        </div>
        {/* Timer tab removed (Gap 3c/4): rest countdown moved inline to ExerciseCardV2 */}
        <div style={{ display: activeTab === 'coach' ? 'block' : 'none' }}>
          <CoachTab
            sessionId={sessionId!}
            programId={(session as { program_id?: string }).program_id ?? null}
            currentExercise={currentExercise}
            session={session}
            userId={userId}
          />
        </div>
      </div>

      {/* GAP 8 ROOT CAUSE DIAGNOSIS: FinishWorkoutDialog is a Radix <Dialog> (React portal),
          NOT a native browser dialog. Playwright probe used page.once('dialog') which only
          catches window.alert/confirm — so the dialog was never detected. The product code
          IS correctly wired: Finish button → setShowFinishDialog(true) → Dialog renders →
          onConfirm → finishSession.mutate → onSuccess → navigate('/history').
          Fix: add data-testid="finish-dialog-confirm" to the confirm button (done in
          FinishWorkoutDialog.tsx) + rewrite T17 probe to click it via testid. */}
      <FinishWorkoutDialog
        open={showFinishDialog}
        setCount={doneSets}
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
                  state: {
                    justFinished: sessionId,
                    prs: result.new_pr_exercise_ids,
                  },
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
