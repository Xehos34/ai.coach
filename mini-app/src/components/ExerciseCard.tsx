import { Suspense, lazy } from 'react';
import { extractYouTubeId } from '@/lib/youtube';
import { WeightStepper } from './WeightStepper';
import { RepsStepper } from './RepsStepper';
import { RpeButtonRow } from './RpeButtonRow';
import { SetRow } from './SetRow';

const LiteYouTubeEmbed = lazy(() => import('react-lite-youtube-embed'));

interface Exercise {
  id: string;
  name: string;
  video_url: string | null;
  form_cues: string[] | null;
  muscle_group_primary: string;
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
  exercise: WorkoutExercise;
  weight: number;
  reps: number;
  onWeightChange: (n: number) => void;
  onRepsChange: (n: number) => void;
  onLogSet: (rpe: number) => void;
  disabled?: boolean;
}

export function ExerciseCard({
  exercise,
  weight,
  reps,
  onWeightChange,
  onRepsChange,
  onLogSet,
  disabled,
}: Props) {
  const ytId = extractYouTubeId(exercise.exercise.video_url);
  const loggedSets = exercise.workout_sets.filter((s) => s.completed && !s.skipped);
  const nextSetNumber = loggedSets.length + 1;

  return (
    <div className="flex flex-col gap-4">
      {/* Video thumbnail */}
      {ytId ? (
        <Suspense fallback={<div className="aspect-video bg-muted rounded-lg animate-pulse" />}>
          <LiteYouTubeEmbed id={ytId} title={exercise.exercise.name} poster="hqdefault" />
        </Suspense>
      ) : (
        <div className="aspect-video bg-muted rounded-lg flex items-center justify-center text-muted-foreground text-sm">
          No video
        </div>
      )}

      {/* Exercise name */}
      <h2 className="text-2xl font-bold">{exercise.exercise.name}</h2>

      {/* Form cues */}
      {exercise.exercise.form_cues && exercise.exercise.form_cues.length > 0 && (
        <div>
          <h3 className="text-xl font-bold mb-2">Form cues</h3>
          <ul className="list-disc list-inside space-y-1">
            {exercise.exercise.form_cues.map((cue, i) => (
              <li key={i} className="text-base">{cue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Logged sets */}
      {loggedSets.map((s) => (
        <SetRow key={s.id} type="logged" set={s} />
      ))}

      {/* Planned sets not yet logged */}
      {Array.from({ length: Math.max(0, exercise.target_sets - loggedSets.length) }, (_, i) => (
        <SetRow
          key={`planned-${i}`}
          type="planned"
          set={{
            setNumber: loggedSets.length + i + 1,
            targetRepsMin: exercise.target_reps_min,
            targetRepsMax: exercise.target_reps_max,
            targetWeightKg: exercise.target_weight_kg,
          }}
        />
      ))}

      {/* Current set input */}
      {nextSetNumber <= exercise.target_sets && (
        <div className="flex flex-col gap-3 mt-2">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Weight (kg)</p>
            <WeightStepper value={weight} onChange={onWeightChange} disabled={disabled} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-1">Reps</p>
            <RepsStepper value={reps} onChange={onRepsChange} disabled={disabled} />
          </div>
          <div>
            <p className="text-sm text-muted-foreground mb-1">RPE</p>
            <RpeButtonRow onSelect={onLogSet} disabled={disabled} />
          </div>
        </div>
      )}
    </div>
  );
}
