// Step 4: plan volume across the mesocycle.
// Pure function — expands week-1 seed program into full mesocycle using the
// volume-prescription table. No MEV/MRV clamping; no two-pass effective-volume math.
//
// Each exercise's sets/reps/rir comes from volumePrescription(muscle, experience, goal, week).
// rest_sec is derived from expectedRestBand.

import type {
  GeneratedProgram, NormalizedProfile, ProgramExercise, ProgramSession, ProgramWeek,
} from '../../_shared/rubric/types.ts';
import { expectedRestBand } from '../../_shared/tables/scaffold.ts';
import { volumePrescription } from '../../_shared/tables/volume-prescription.ts';
import type { StructureDecision } from './02-select-structure.ts';

function cloneExercise(ex: ProgramExercise): ProgramExercise {
  return {
    ...ex,
    muscle_secondary: [...ex.muscle_secondary],
    equipment_required: [...ex.equipment_required],
  };
}

// Midpoint of rest band, clamped to schema bounds [15, 600].
function pickRest(repsLow: number, repsHigh: number, category: ProgramExercise['category']): number {
  const band = expectedRestBand(repsLow, repsHigh, category);
  const mid = Math.round((band.min + band.max) / 2);
  return Math.max(15, Math.min(600, mid));
}

function isCompound(category: ProgramExercise['category']): boolean {
  return category === 'compound_primary' || category === 'compound_secondary';
}

export function planVolume(
  program: GeneratedProgram,
  structure: StructureDecision,
  profile: NormalizedProfile,
): GeneratedProgram {
  const weeks: ProgramWeek[] = [];
  const totalWeeks = structure.mesocycle_weeks;
  const deloadWeek = structure.deload_week;

  // Use week-1 session templates from input as the shape source.
  const templateSessions = program.weeks[0]?.sessions ?? [];

  const catOrder = { compound_primary: 0, compound_secondary: 1, isolation: 2 } as const;

  for (let wk = 1; wk <= totalWeeks; wk++) {
    const is_deload = deloadWeek !== null && wk === deloadWeek;

    const sessions: ProgramSession[] = templateSessions.map((origSess) => {
      const exercises: ProgramExercise[] = origSess.exercises.map((origEx) => {
        const ex = cloneExercise(origEx);
        const rx = volumePrescription(
          ex.muscle_primary,
          profile.experience,
          profile.primary_goal,
          wk,
          is_deload,
          isCompound(ex.category),
        );
        const rest_sec = pickRest(rx.reps_low, rx.reps_high, ex.category);
        return {
          ...ex,
          sets: rx.sets,
          reps_low: rx.reps_low,
          reps_high: rx.reps_high,
          rir: rx.rir,
          rest_sec,
        };
      });

      // Sort compounds before isolations (satisfies G11).
      const sorted = exercises.slice().sort((a, b) => catOrder[a.category] - catOrder[b.category]);

      return {
        week_number: wk,
        session_number: origSess.session_number,
        day_of_week: origSess.day_of_week,
        estimated_duration_min: origSess.estimated_duration_min,
        exercises: sorted,
      };
    });

    weeks.push({ week_number: wk, is_deload, sessions });
  }

  return {
    ...program,
    mesocycle_weeks: totalWeeks,
    weeks,
  };
}
