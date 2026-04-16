import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { SetInputRow } from './SetInputRow';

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

export function ExerciseCardV2({
  workoutExercise,
  isOpen,
  onToggle,
  onLogSet,
  recommendedKg,
  onRestStart,
}: Props) {
  const navigate = useNavigate();
  const { exercise, workout_sets: sets } = workoutExercise;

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
        // FIX (Gap 5): use stable key `set-row-${i}` so SetInputRow stays mounted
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

  // Local state for editing uncompleted set weights/reps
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

  const handleCheck = (s: (typeof allSets)[0], index: number) => {
    if (s.isDone) return;
    const w = getWeight(s) ?? 0;
    const r = getReps(s) ?? 0;
    // FIX (Gap 5): do NOT pass rpe — Task 2 strips rpe from the insert payload
    onLogSet({
      workoutExerciseId: workoutExercise.id,
      setNumber: index + 1,
      weightKg: w,
      reps: r,
      rpe: 0, // placeholder — useLogSet strips this before insert (see useLogSet.ts)
      restSeconds: workoutExercise.rest_seconds,
    });
  };

  const handleRpeChange = (_rpe: number) => {
    // RPE update handled separately via useUpdateSet in Task 3+
    // Rest start is deferred to InlineRestCountdown in Task 6
    onRestStart(workoutExercise.rest_seconds);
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
            {/* Exercise history link */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/exercises?highlight=${exercise.id}`);
              }}
              className="text-t4 hover:text-t2 transition-colors ml-1"
              aria-label="Exercise history"
            >
              <Clock size={13} />
            </button>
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
            <SetInputRow
              key={s.key}
              index={i}
              weight={getWeight(s) ?? 0}
              reps={getReps(s) ?? 0}
              isDone={s.isDone}
              isNext={
                !allDone &&
                (nextSetIdx >= 0 ? i === nextSetIdx : i === doneCount)
              }
              rpe={s.rpe}
              onWeightChange={(v) => updateLocal(s.key, 'weight', v)}
              onRepsChange={(v) => updateLocal(s.key, 'reps', v)}
              onCheck={() => handleCheck(s, i)}
              onRpeChange={handleRpeChange}
            />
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
