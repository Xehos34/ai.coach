import { useState } from 'react';
import { ExerciseCardV2 } from './ExerciseCardV2';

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

interface Session {
  id: string;
  workout_exercises: WorkoutExercise[];
  [key: string]: unknown;
}

interface Props {
  session: Session;
  userId: string;
  onLogSet: (params: {
    sessionId: string;
    workoutExerciseId: string;
    userId: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number;
    restSeconds: number;
  }) => void;
  onRestStart: (seconds: number) => void;
}

export function LogTab({ session, userId, onLogSet, onRestStart }: Props) {
  const [openIdx, setOpenIdx] = useState(0);

  const handleLogSet = (params: {
    workoutExerciseId: string;
    setNumber: number;
    weightKg: number;
    reps: number;
    rpe: number;
    restSeconds: number;
  }) => {
    onLogSet({
      sessionId: session.id,
      userId,
      ...params,
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {session.workout_exercises.map((we, i) => (
        <ExerciseCardV2
          key={we.id}
          workoutExercise={we}
          isOpen={openIdx === i}
          onToggle={() => setOpenIdx(openIdx === i ? -1 : i)}
          userId={userId}
          sessionId={session.id}
          onLogSet={handleLogSet}
          recommendedKg={we.target_weight_kg}
          onRestStart={onRestStart}
        />
      ))}

      {/* Add exercise button */}
      <button
        type="button"
        className="w-full p-3 rounded-xl border border-dashed border-stroke bg-raised text-t3 text-xs font-medium"
      >
        + Add exercise
      </button>
    </div>
  );
}
