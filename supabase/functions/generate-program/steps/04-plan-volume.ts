// Step 4: plan volume across the mesocycle.
// Pure function — expands week-1 seed program into full mesocycle with:
//   - Baseline sets/reps/rir/rest from scaffold per (goal × category)
//   - Progressive overload via progressionDelta walked forward
//   - Deload week override (volume drop ≥20%)
//   - MEV–MRV clamping on weekly primary-muscle volume
//   - Rest band midpoint from expectedRestBand

import type {
  GeneratedProgram, NormalizedProfile, ProgramExercise, ProgramSession, ProgramWeek, Muscle,
} from '../../_shared/rubric/types.ts';
import { scaffoldFor, expectedRestBand } from '../../_shared/tables/scaffold.ts';
import { landmarkFor } from '../../_shared/tables/volume-landmarks.ts';
import { progressionDelta } from '../../_shared/tables/progression.ts';
import type { StructureDecision } from './02-select-structure.ts';

function cloneExercise(ex: ProgramExercise): ProgramExercise {
  return {
    ...ex,
    muscle_secondary: [...ex.muscle_secondary],
    equipment_required: [...ex.equipment_required],
  };
}

// Midpoint of a rest band, clamped to schema bounds.
function pickRest(repsLow: number, repsHigh: number, category: ProgramExercise['category']): number {
  const band = expectedRestBand(repsLow, repsHigh, category);
  const mid = Math.round((band.min + band.max) / 2);
  return Math.max(15, Math.min(600, mid));
}

// Clamp sets to [1, 10] to respect schema, and overall volume to MRV.
function clampSets(n: number): number {
  return Math.max(1, Math.min(10, Math.round(n)));
}

// Populate a single exercise with scaffold baseline sets/reps/rir/rest.
function seedBaseline(ex: ProgramExercise, profile: NormalizedProfile): ProgramExercise {
  const row = scaffoldFor(profile.primary_goal, ex.category);
  const reps_low = row.reps_low;
  const reps_high = row.reps_high;
  const rir = row.rir;
  return {
    ...ex,
    sets: row.sets,
    reps_low,
    reps_high,
    rir,
    rest_sec: pickRest(reps_low, reps_high, ex.category),
  };
}

// Scale every exercise's sets by a factor, floor at 1.
function scaleSetsByMuscle(exercises: ProgramExercise[], muscle: Muscle, factor: number): void {
  for (const ex of exercises) {
    if (ex.muscle_primary === muscle) {
      ex.sets = Math.max(1, Math.round(ex.sets * factor));
    }
  }
}

// Compute weekly sets per primary muscle from a list of exercises.
function weeklySetsByPrimary(exercises: ProgramExercise[]): Map<Muscle, number> {
  const m = new Map<Muscle, number>();
  for (const ex of exercises) m.set(ex.muscle_primary, (m.get(ex.muscle_primary) ?? 0) + ex.sets);
  return m;
}

// Clamp primary-muscle weekly volume to [MEV, MRV]. Non-deload weeks only.
function clampToLandmarks(exercises: ProgramExercise[], profile: NormalizedProfile, hardFloor: boolean): void {
  const tally = weeklySetsByPrimary(exercises);
  for (const [muscle, setsCount] of tally) {
    const lm = landmarkFor(muscle, profile.experience);
    if (setsCount > lm.mrv) {
      scaleSetsByMuscle(exercises, muscle, lm.mrv / setsCount);
    }
    if (hardFloor && setsCount < lm.mev && setsCount > 0) {
      // Bump each exercise by factor to reach MEV (but don't exceed MRV).
      const target = Math.min(lm.mrv, lm.mev);
      const factor = target / setsCount;
      for (const ex of exercises) {
        if (ex.muscle_primary === muscle) {
          ex.sets = clampSets(ex.sets * factor);
        }
      }
      // Re-verify; if still below MEV (due to rounding floor), add +1 sets to as many exercises as needed.
      let now = 0;
      for (const ex of exercises) if (ex.muscle_primary === muscle) now += ex.sets;
      let idx = 0;
      const pool = exercises.filter((e) => e.muscle_primary === muscle);
      while (now < lm.mev && pool.length > 0 && idx < 100) {
        const target = pool[idx % pool.length];
        if (target.sets < 10) {
          target.sets += 1;
          now += 1;
        }
        idx++;
      }
    }
  }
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

  for (let wk = 1; wk <= totalWeeks; wk++) {
    const is_deload = deloadWeek !== null && wk === deloadWeek;
    const delta = progressionDelta(structure.progression_model, wk, is_deload);

    const sessions: ProgramSession[] = templateSessions.map((origSess) => {
      const exercises: ProgramExercise[] = origSess.exercises.map((origEx) => {
        const seeded = seedBaseline(cloneExercise(origEx), profile);
        // Apply deltas: sets, reps_high, rir
        const newSets = clampSets(seeded.sets + delta.set_delta);
        const newRepsHigh = Math.max(seeded.reps_low, Math.round(seeded.reps_high + delta.rep_delta));
        const newRir = Math.max(0, Math.min(5, Math.round(seeded.rir + delta.rir_delta)));
        const rest_sec = pickRest(seeded.reps_low, newRepsHigh, seeded.category);
        return {
          ...seeded,
          sets: newSets,
          reps_high: newRepsHigh,
          rir: newRir,
          rest_sec,
        };
      });

      // Per-muscle clamp happens at the week level (below). Per-session exercises here
      // carry raw baseline; we tune weekly after.
      return {
        week_number: wk,
        session_number: origSess.session_number,
        day_of_week: origSess.day_of_week,
        estimated_duration_min: origSess.estimated_duration_min,
        exercises,
      };
    });

    // Flatten all exercises for this week, clamp to MEV-MRV.
    const allEx: ProgramExercise[] = [];
    for (const s of sessions) for (const ex of s.exercises) allEx.push(ex);

    if (!is_deload) {
      // Non-deload weeks: enforce floor (MEV) and ceiling (MRV).
      clampToLandmarks(allEx, profile, true);
    } else {
      // Deload weeks: enforce ≥20% drop vs MRV-adjusted prior-week volume.
      // Prior week is the last entry in `weeks`; compute and apply factor.
      const prior = weeks[weeks.length - 1];
      if (prior) {
        let prevTotal = 0;
        for (const s of prior.sessions) for (const ex of s.exercises) prevTotal += ex.sets;
        let nowTotal = 0;
        for (const ex of allEx) nowTotal += ex.sets;
        if (prevTotal > 0) {
          const requiredMax = Math.floor(prevTotal * 0.78); // ≥22% drop — buffer against rounding
          if (nowTotal > requiredMax) {
            const factor = requiredMax / nowTotal;
            for (const ex of allEx) ex.sets = Math.max(1, Math.floor(ex.sets * factor));
            // Recount — if still above cap after flooring, shave one set at a time.
            let cur = 0;
            for (const ex of allEx) cur += ex.sets;
            let i = 0;
            while (cur > requiredMax && i < 500) {
              const target = allEx[i % allEx.length];
              if (target.sets > 1) { target.sets -= 1; cur -= 1; }
              i++;
            }
          }
        }
      }
    }

    // Rest bands may have shifted as reps/RIR changed — reapply midpoint.
    for (const ex of allEx) ex.rest_sec = pickRest(ex.reps_low, ex.reps_high, ex.category);

    weeks.push({ week_number: wk, is_deload, sessions });
  }

  return {
    ...program,
    mesocycle_weeks: totalWeeks,
    weeks,
  };
}
