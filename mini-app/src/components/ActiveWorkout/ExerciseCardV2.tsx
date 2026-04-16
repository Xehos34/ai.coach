import { useState, useRef, useCallback } from 'react';
import { SetInputRow } from './SetInputRow';
import { InlineRestCountdown } from './InlineRestCountdown';
import { useUpdateSet } from '@/features/session/useUpdateSet';
import { useUncheckSet } from '@/features/session/useUncheckSet';
import { getRestSeconds } from '@/features/session/restTierLookup';

interface Exercise {
  id: string;
  name: string;
  video_url: string | null;
  form_cues: string[] | null;
  muscle_group_primary: string;
  category?: string;
  movement_pattern?: string | null;
  equipment_required?: string[] | null;
}

interface WorkoutSet {
  id: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
  skipped: boolean;
}

interface WorkoutExercise {
  id: string;
  order_in_session: number;
  target_sets: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
  target_weight_kg: number | null;
  rest_seconds: number;
  exercise: Exercise;
  workout_sets: WorkoutSet[];
}

interface Props {
  workoutExercise: WorkoutExercise;
  isOpen: boolean;
  onToggle: () => void;
  userId: string;
  sessionId: string;
  onLogSet: (params: {
    workoutExerciseId: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number;
    restSeconds: number;
  }) => void;
  recommendedKg?: number | null;
  onRestStart: (seconds: number) => void;
}

/** Inline debounce helper — 400ms delay for weight/reps PATCH calls */
function useDebounced<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number
): T {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  return useCallback(
    (...args: Parameters<T>) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => fn(...args), delay);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fn, delay]
  ) as T;
}

export function ExerciseCardV2({
  workoutExercise,
  isOpen,
  onToggle,
  sessionId,
  onLogSet,
  recommendedKg,
  onRestStart,
}: Props) {
  const { exercise, workout_sets: sets } = workoutExercise;

  const updateSet = useUpdateSet();
  const uncheckSet = useUncheckSet();

  const completedSets = sets.filter((s) => s.completed && !s.skipped);
  const doneCount = completedSets.length;
  const totalSets = Math.max(workoutExercise.target_sets, sets.length);
  const allDone = doneCount >= totalSets && totalSets > 0;

  // Find next uncompleted set index
  const nextSetIdx = sets.findIndex((s) => !s.completed && !s.skipped);

  // Build full set list: existing DB sets + planned (unfilled) sets
  const allSets: Array<{
    key: string;
    weight: number | null;
    reps: number | null;
    isDone: boolean;
    rpe: number | null;
    dbSetId?: string;
    setNumber: number;
  }> = [];

  for (let i = 0; i < totalSets; i++) {
    const dbSet = sets[i];
    // FIX (Gap 2): fallback chain — target → recommendedKg → last completed set weight
    // Scan previously-built allSets for the most recent completed set of this exercise
    const lastDoneSet = [...allSets].reverse().find((s) => s.isDone);
    const lastCompletedWeight = lastDoneSet?.weight ?? null;
    const lastCompletedReps = lastDoneSet?.reps ?? null;

    if (dbSet) {
      allSets.push({
        // FIX (Gap 5): stable key `set-row-${i}` so SetInputRow stays mounted
        // across the pre-log → post-log refetch (prevents showRpe state reset).
        key: `set-row-${i}`,
        weight: dbSet.weight_kg ?? recommendedKg ?? workoutExercise.target_weight_kg ?? lastCompletedWeight,
        reps: dbSet.reps ?? workoutExercise.target_reps_min ?? lastCompletedReps,
        isDone: dbSet.completed && !dbSet.skipped,
        rpe: dbSet.rpe,
        dbSetId: dbSet.id,
        setNumber: dbSet.set_number,
      });
    } else {
      allSets.push({
        key: `set-row-${i}`,
        weight: recommendedKg ?? workoutExercise.target_weight_kg ?? lastCompletedWeight,
        reps: workoutExercise.target_reps_min ?? lastCompletedReps,
        isDone: false,
        rpe: null,
        setNumber: i + 1,
      });
    }
  }

  // Track which set index has an active rest countdown (set after check, cleared on skip/complete)
  const [activeRestSetIdx, setActiveRestSetIdx] = useState<number | null>(null);

  // Local state for editing uncompleted set weights/reps before they're logged
  const [localEdits, setLocalEdits] = useState<
    Record<string, { weight?: number; reps?: number }>
  >({});

  const getWeight = (s: (typeof allSets)[0]): number | null =>
    localEdits[s.key]?.weight ?? s.weight;
  const getReps = (s: (typeof allSets)[0]): number | null =>
    localEdits[s.key]?.reps ?? s.reps;

  const updateLocal = (key: string, field: 'weight' | 'reps', val: number) => {
    setLocalEdits((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: val },
    }));
  };

  // Debounced PATCH for already-logged set weight/reps changes
  const debouncedUpdateWeight = useDebounced(
    useCallback(
      (setId: string, weight_kg: number) => {
        updateSet.mutate({ setId, sessionId, patch: { weight_kg } });
      },
      [updateSet, sessionId]
    ),
    400
  );

  const debouncedUpdateReps = useDebounced(
    useCallback(
      (setId: string, reps: number) => {
        updateSet.mutate({ setId, sessionId, patch: { reps } });
      },
      [updateSet, sessionId]
    ),
    400
  );

  const handleCheck = (s: (typeof allSets)[0], index: number) => {
    if (s.isDone) return;
    const w = getWeight(s) ?? 0;
    const r = getReps(s) ?? 0;
    if (s.dbSetId) {
      // Existing placeholder row (e.g. scaffolded by program generator) — flip completed via PATCH
      // instead of INSERTing a duplicate set_number row.
      updateSet.mutate({
        setId: s.dbSetId,
        sessionId,
        patch: { completed: true, weight_kg: w, reps: r },
      });
    } else {
      // No DB row yet — INSERT via useLogSet. Use s.setNumber (not index+1) so re-checks after
      // an uncheck don't collide with the existing row's set_number.
      onLogSet({
        workoutExerciseId: workoutExercise.id,
        setNumber: s.setNumber,
        weightKg: w,
        reps: r,
        rpe: 0,
        restSeconds: workoutExercise.rest_seconds,
      });
    }
    setActiveRestSetIdx(index);
  };

  const handleRpeChange = (s: (typeof allSets)[0], rpeValue: number) => {
    if (s.dbSetId) {
      // Wire RPE update through useUpdateSet — POST-insert PATCH, never in the initial insert
      updateSet.mutate({ setId: s.dbSetId, sessionId, patch: { rpe: rpeValue } });
    }
    // Notify parent in case it needs to start a timer (legacy; inline countdown handles this now)
    onRestStart(getRestSeconds(exercise));
  };

  const handleUncheck = (s: (typeof allSets)[0], index: number) => {
    if (s.dbSetId) {
      uncheckSet.mutate({ setId: s.dbSetId, sessionId });
    }
    // Clear countdown for this set if it was active
    if (activeRestSetIdx === index) {
      setActiveRestSetIdx(null);
    }
  };

  const handleWeightChange = (s: (typeof allSets)[0], v: number) => {
    if (s.dbSetId) {
      // Logged set: update local immediately, debounce PATCH
      updateLocal(s.key, 'weight', v);
      debouncedUpdateWeight(s.dbSetId, v);
    } else {
      updateLocal(s.key, 'weight', v);
    }
  };

  const handleRepsChange = (s: (typeof allSets)[0], v: number) => {
    if (s.dbSetId) {
      updateLocal(s.key, 'reps', v);
      debouncedUpdateReps(s.dbSetId, v);
    } else {
      updateLocal(s.key, 'reps', v);
    }
  };

  return (
    <div
      className={`bg-raised rounded-xl border overflow-hidden ${
        allDone ? 'border-teal/25' : 'border-stroke'
      }`}
    >
      {/* Header */}
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-3.5 py-3 flex justify-between items-center text-left"
      >
        <div>
          <div className="flex items-center gap-1.5">
            {allDone && (
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--teal)"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
            <span
              className={`text-sm font-semibold ${
                allDone ? 'text-t3 line-through' : 'text-t1'
              }`}
            >
              {exercise.name}
            </span>
            {/* TODO: repurpose clock icon for timed exercises (planks) when is_timed column is added.
                Gap 4: Clock icon removed — UAT confirmed it was misused as a history link. */}
          </div>
          <span className="text-[11px] text-t4 mt-0.5 block">
            {doneCount}/{totalSets} sets
          </span>
        </div>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--t4)"
          strokeWidth="2"
          strokeLinecap="round"
          className={`transition-transform ${isOpen ? 'rotate-180' : ''}`}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {/* Expanded body */}
      {isOpen && (
        <div className="px-3.5 pb-3">
          {/* Video: hide when null (AW-VID-*) */}
          {exercise.video_url && (
            <div className="mb-2 rounded-md overflow-hidden aspect-video bg-elevated">
              <img
                src={exercise.video_url}
                alt={exercise.name}
                loading="lazy"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLElement).parentElement!.style.display =
                    'none';
                }}
              />
            </div>
          )}

          {/* Column headers */}
          <div className="grid grid-cols-[24px_1fr_1fr_32px] gap-2 pl-2 pb-1 text-[9px] text-t4 font-semibold uppercase">
            <span>#</span>
            <span className="text-center">kg</span>
            <span className="text-center">reps</span>
            <span />
          </div>

          {/* Set rows */}
          {allSets.map((s, i) => (
            <div key={s.key}>
              <SetInputRow
                index={i}
                weight={getWeight(s) ?? 0}
                reps={getReps(s) ?? 0}
                isDone={s.isDone}
                isNext={
                  !allDone &&
                  (nextSetIdx >= 0 ? i === nextSetIdx : i === doneCount)
                }
                rpe={s.rpe}
                onWeightChange={(v) => handleWeightChange(s, v)}
                onRepsChange={(v) => handleRepsChange(s, v)}
                onCheck={() => handleCheck(s, i)}
                onUncheck={() => handleUncheck(s, i)}
                onRpeChange={(rpe) => handleRpeChange(s, rpe)}
              />
              {/* Inline rest countdown: shown below the most-recently-checked set */}
              {activeRestSetIdx === i && (
                <InlineRestCountdown
                  durationSec={getRestSeconds(exercise)}
                  onSkip={() => setActiveRestSetIdx(null)}
                  onComplete={() => setActiveRestSetIdx(null)}
                />
              )}
            </div>
          ))}

          {/* Add set button */}
          <button
            type="button"
            className="w-full border border-dashed border-stroke bg-transparent text-t4 text-[11px] rounded-md py-1.5 mt-2"
          >
            + Add set
          </button>
        </div>
      )}
    </div>
  );
}
