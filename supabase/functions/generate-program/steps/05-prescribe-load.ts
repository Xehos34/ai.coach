// Step 5: prescribe load per set.
// - If profile has training_maxes[exercise_id], emit load_pct via Epley-reverse (reps, rir).
// - Otherwise emit subjective RIR cue.
// Pure function — no transport.

import type {
  GeneratedProgram, NormalizedProfile, ProgramExercise,
} from '../../_shared/rubric/types.ts';

// Epley-reverse: given reps and RIR, what % of 1RM is this set?
// load_pct = 100 / (1 + (effectiveReps / 30))
// effectiveReps = reps + rir (reps-to-failure for the loaded weight).
function epleyReverse(reps: number, rir: number): number {
  const effective = reps + rir;
  const pct = 100 / (1 + effective / 30 + rir * 0.0333);
  // Clamp to reasonable prescription bounds.
  return Math.max(30, Math.min(95, Math.round(pct)));
}

function rirCue(rir: number): string {
  if (rir <= 0) return 'go to failure on the final rep';
  if (rir === 1) return 'leave 1 rep in reserve (RIR 1)';
  if (rir === 2) return 'leave 2 reps in reserve (RIR 2)';
  if (rir >= 3) return `leave ${rir} reps in reserve (RIR ${rir})`;
  return `RIR ${rir}`;
}

export function prescribeLoad(
  program: GeneratedProgram,
  profile: NormalizedProfile,
): GeneratedProgram {
  const maxes = (profile as unknown as { training_maxes?: Record<string, number> }).training_maxes ?? {};
  const weeks = program.weeks.map((w) => ({
    ...w,
    sessions: w.sessions.map((s) => ({
      ...s,
      exercises: s.exercises.map((ex) => {
        const rec: ProgramExercise & { load_pct?: number; load_cue?: string } = { ...ex };
        const max = maxes[ex.exercise_id];
        if (typeof max === 'number' && Number.isFinite(max) && max > 0) {
          const reps = Math.round((ex.reps_low + ex.reps_high) / 2);
          rec.load_pct = epleyReverse(reps, ex.rir);
        } else {
          rec.load_cue = rirCue(ex.rir);
        }
        return rec;
      }),
    })),
  }));
  return { ...program, weeks };
}
