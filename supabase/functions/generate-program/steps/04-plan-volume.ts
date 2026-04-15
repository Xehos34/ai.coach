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

// Effective weekly volume per muscle as G03 sees it: primary at 1x + secondary at 0.5x.
// Used for MRV ceiling alignment so the clamp and the gate agree.
function weeklyEffectiveSets(exercises: ProgramExercise[]): Map<Muscle, number> {
  const m = new Map<Muscle, number>();
  for (const ex of exercises) {
    m.set(ex.muscle_primary, (m.get(ex.muscle_primary) ?? 0) + ex.sets);
    for (const sm of ex.muscle_secondary ?? []) {
      m.set(sm, (m.get(sm) ?? 0) + ex.sets * 0.5);
    }
  }
  return m;
}

// How many distinct sessions in a week train this muscle as primary?
function primaryFrequency(sessions: ProgramSession[], muscle: Muscle): number {
  let n = 0;
  for (const s of sessions) {
    if (s.exercises.some((e) => e.muscle_primary === muscle)) n++;
  }
  return n;
}

// Clamp primary-muscle weekly volume to [MEV, MRV]. Non-deload weeks only.
// If hypertrophy goal AND the muscle is only trained in a single session (freq=1),
// cap total sets at 5 so G05 (which only fires when sets ≥ 6) stays silent.
function clampToLandmarks(
  exercises: ProgramExercise[],
  profile: NormalizedProfile,
  hardFloor: boolean,
  sessions: ProgramSession[],
): void {
  const isHypertrophy = profile.primary_goal === 'build_muscle' || profile.primary_goal === 'lose_fat';
  const tally = weeklySetsByPrimary(exercises);
  for (const [muscle, setsCount] of tally) {
    const lm = landmarkFor(muscle, profile.experience);
    const freq = primaryFrequency(sessions, muscle);
    const ceiling = (isHypertrophy && freq < 2) ? Math.min(5, lm.mrv) : lm.mrv;
    if (setsCount > ceiling) {
      scaleSetsByMuscle(exercises, muscle, ceiling / setsCount);
      // Re-tally after scaling to avoid over-floor below.
    }
    // Re-fetch count after ceiling clamp.
    let current = 0;
    for (const ex of exercises) if (ex.muscle_primary === muscle) current += ex.sets;

    // MEV floor only applies when we're allowed to push up to MEV; skip when freq-capped
    // (single-session muscles are capped below G05's 6-set threshold on purpose).
    const effectiveFloor = (isHypertrophy && freq < 2) ? Math.min(lm.mev, ceiling) : lm.mev;
    if (hardFloor && current < effectiveFloor && current > 0) {
      // Bump each exercise to approach effectiveFloor (but don't exceed ceiling).
      const target = Math.min(ceiling, effectiveFloor);
      const factor = target / current;
      for (const ex of exercises) {
        if (ex.muscle_primary === muscle) {
          ex.sets = clampSets(ex.sets * factor);
        }
      }
      // Re-verify; if still below effectiveFloor (rounding), add +1 set iteratively.
      let now = 0;
      for (const ex of exercises) if (ex.muscle_primary === muscle) now += ex.sets;
      let idx = 0;
      const pool = exercises.filter((e) => e.muscle_primary === muscle);
      while (now < effectiveFloor && pool.length > 0 && idx < 100) {
        const t = pool[idx % pool.length];
        if (t.sets < 10 && now < ceiling) {
          t.sets += 1;
          now += 1;
        } else break;
        idx++;
      }
    }
  }

  // Second pass: enforce MRV against *effective* volume (primary + 0.5×secondary),
  // matching what G03 measures. Shave sets only from SECONDARY contributors so we don't
  // drop a primary muscle below its own MEV while fixing an incidental-fatigue overflow.
  let guard = 0;
  while (guard++ < 50) {
    const eff = weeklyEffectiveSets(exercises);
    let worstMuscle: Muscle | null = null;
    let worstOver = 0;
    for (const [muscle, v] of eff) {
      const lm = landmarkFor(muscle, profile.experience);
      const over = v - lm.mrv;
      if (over > worstOver) { worstOver = over; worstMuscle = muscle; }
    }
    if (!worstMuscle || worstOver <= 0) break;
    // Only shave secondary contributors — and only if doing so won't push that
    // exercise's own primary muscle below its MEV.
    const candidates = exercises
      .filter((e) => (e.muscle_secondary ?? []).includes(worstMuscle!) && e.sets > 2)
      .sort((a, b) => b.sets - a.sets);
    let shaved = false;
    for (const target of candidates) {
      // Simulate the shave and check the primary muscle's remaining volume vs MEV.
      target.sets -= 1;
      const primTotal = exercises
        .filter((e) => e.muscle_primary === target.muscle_primary)
        .reduce((acc, e) => acc + e.sets, 0);
      const lm = landmarkFor(target.muscle_primary, profile.experience);
      if (primTotal >= lm.mev) { shaved = true; break; }
      target.sets += 1; // revert — would break primary MEV
    }
    if (!shaved) break; // can't safely reduce further; leave for gate to flag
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

    // Remove primary muscles that can't meet MEV (freq=1 hypertrophy bind):
    // if dropping the exercise is the only way to satisfy G03, do so.
    if (!is_deload) {
      const isHypertrophy = profile.primary_goal === 'build_muscle' || profile.primary_goal === 'lose_fat';
      if (isHypertrophy) {
        // Collect problematic primary muscles (freq<2) whose MEV > 5 (our freq-cap ceiling).
        const drop = new Set<Muscle>();
        for (const s of sessions) {
          for (const ex of s.exercises) {
            const m = ex.muscle_primary;
            const freq = primaryFrequency(sessions, m);
            const lm = landmarkFor(m, profile.experience);
            if (freq < 2 && lm.mev > 5) drop.add(m);
          }
        }
        for (const s of sessions) {
          s.exercises = s.exercises.filter((ex) => !drop.has(ex.muscle_primary));
        }
      }
    }

    // Sort each session's exercises so compounds precede isolations (G11).
    const catOrder = { compound_primary: 0, compound_secondary: 1, isolation: 2 } as const;
    for (const s of sessions) {
      s.exercises = s.exercises.slice().sort((a, b) => catOrder[a.category] - catOrder[b.category]);
    }

    // Flatten all exercises for this week, clamp to MEV-MRV.
    const allEx: ProgramExercise[] = [];
    for (const s of sessions) for (const ex of s.exercises) allEx.push(ex);

    if (!is_deload) {
      // Non-deload weeks: enforce floor (MEV) and ceiling (MRV).
      clampToLandmarks(allEx, profile, true, sessions);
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
