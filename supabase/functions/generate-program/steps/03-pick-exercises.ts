// Step 3: pick exercises per session — fully deterministic, no LLM.
//
// For each session template (from split-selection):
//   For each movement_pattern in template order:
//     1. Filter whitelist by equipment + injury contraindications (same as before)
//     2. Filter to exercises matching the pattern AND the session's emphasis muscles
//     3. If exact pattern+muscle filter is empty, fall back to pattern-only filter
//     4. If still empty, widen to pattern-family prefix match
//     5. Last resort: any unused exercise from the narrowed pool
//     6. Rank by rank desc, compound-first, then alphabetically for determinism
//     7. Pick the top-ranked exercise not already used in this session
//
// No dedup caveats needed — the algorithm cannot pick duplicates.

import type {
  NormalizedProfile, GeneratedProgram, ProgramExercise, ProgramSession, ProgramWeek,
  Muscle, ExerciseCategory,
} from '../../_shared/rubric/types.ts';
import { contraindicationFor } from '../../_shared/tables/contraindications.ts';
import type { StructureDecision } from './02-select-structure.ts';

// DB exercise row shape.
export interface Exercise {
  id: string;
  name: string;
  muscle_primary: Muscle;
  muscle_secondary?: Muscle[];
  equipment_required: string[];
  category: ExerciseCategory;
  movement_pattern: string;
  rank?: number; // higher = better (hybrid search score or RP priority). Defaults to 0.
}

// Category sort order: compounds before isolations.
const CAT_ORDER: Record<ExerciseCategory, number> = {
  compound_primary: 0,
  compound_secondary: 1,
  isolation: 2,
};

// Filter whitelist by user equipment and injury contraindications.
function narrowWhitelist(whitelist: Exercise[], profile: NormalizedProfile): Exercise[] {
  const avail = new Set(profile.equipment_access);
  const contras = profile.injury_tags.map(contraindicationFor).filter((c): c is NonNullable<typeof c> => !!c);
  const forbiddenPatterns = new Set(contras.flatMap((c) => c.forbidden_movement_patterns));
  const forbiddenSubstrings = contras.flatMap((c) => c.forbidden_exercise_name_substrings);

  return whitelist.filter((ex) => {
    // Equipment: every required (non-bodyweight) must be in user's available set.
    for (const eq of ex.equipment_required) {
      if (eq === 'bodyweight') continue;
      if (!avail.has(eq)) return false;
    }
    // Forbidden movement pattern.
    if (forbiddenPatterns.has(ex.movement_pattern)) return false;
    // Forbidden name substring.
    const nameLc = ex.name.toLowerCase();
    for (const sub of forbiddenSubstrings) {
      if (nameLc.includes(sub)) return false;
    }
    return true;
  });
}

// Sort candidates deterministically: rank desc, compound-first, then alphabetically.
function sortCandidates(candidates: Exercise[]): Exercise[] {
  return candidates.slice().sort((a, b) => {
    // Higher rank first.
    const rankDiff = (b.rank ?? 0) - (a.rank ?? 0);
    if (rankDiff !== 0) return rankDiff;
    // Compound before isolation.
    const catDiff = CAT_ORDER[a.category] - CAT_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    // Alphabetically for full determinism.
    return a.name.localeCompare(b.name);
  });
}

// Pick the top-ranked exercise for a slot, not already used in this session.
function pickForSlot(
  narrowed: Exercise[],
  desiredPattern: string,
  emphasisSet: Set<string>,
  usedInSession: Set<string>,
): Exercise | undefined {
  // Pass 1: pattern match AND emphasis muscle match.
  const pass1 = sortCandidates(
    narrowed.filter((ex) =>
      ex.movement_pattern === desiredPattern &&
      (emphasisSet.has(ex.muscle_primary) || (ex.muscle_secondary ?? []).some((m) => emphasisSet.has(m))) &&
      !usedInSession.has(ex.id)
    )
  );
  if (pass1.length > 0) return pass1[0];

  // Pass 2: pattern match only (relax emphasis).
  const pass2 = sortCandidates(
    narrowed.filter((ex) =>
      ex.movement_pattern === desiredPattern &&
      !usedInSession.has(ex.id)
    )
  );
  if (pass2.length > 0) return pass2[0];

  // Pass 3: widen to pattern-family by first word (e.g. vertical_push → any vertical_*).
  const patternPrefix = desiredPattern.split('_')[0];
  const pass3 = sortCandidates(
    narrowed.filter((ex) =>
      ex.movement_pattern.startsWith(patternPrefix) &&
      !usedInSession.has(ex.id)
    )
  );
  if (pass3.length > 0) return pass3[0];

  // Pass 4: any unused exercise from the narrowed pool.
  const pass4 = sortCandidates(narrowed.filter((ex) => !usedInSession.has(ex.id)));
  return pass4[0];
}

export function pickExercises(
  structure: StructureDecision,
  profile: NormalizedProfile,
  whitelist: Exercise[],
): { program: GeneratedProgram; caveats: string[] } {
  const caveats: string[] = [];
  const narrowed = narrowWhitelist(whitelist, profile);

  const sessions: ProgramSession[] = [];

  for (let i = 0; i < structure.split.length; i++) {
    const tmpl = structure.split[i];
    const patterns = tmpl.movement_patterns;
    const emphasisSet = new Set<string>(tmpl.muscle_emphasis);
    const usedInSession = new Set<string>();
    const exercises: ProgramExercise[] = [];

    for (let slot = 0; slot < patterns.length; slot++) {
      const desiredPattern = patterns[slot];
      const chosen = pickForSlot(narrowed, desiredPattern, emphasisSet, usedInSession);

      if (!chosen) {
        caveats.push(`Session ${i + 1} slot ${slot} (${desiredPattern}): no viable candidate after narrowing`);
        continue;
      }

      usedInSession.add(chosen.id);

      exercises.push({
        exercise_id: chosen.id,
        exercise_name: chosen.name,
        muscle_primary: chosen.muscle_primary,
        muscle_secondary: chosen.muscle_secondary ?? [],
        equipment_required: chosen.equipment_required.slice(),
        category: chosen.category,
        movement_pattern: chosen.movement_pattern,
        // Placeholder values — step 4 overwrites these.
        sets: 3,
        reps_low: 8,
        reps_high: 12,
        rir: 2,
        rest_sec: 120,
      });
    }

    sessions.push({
      week_number: 1,
      session_number: i + 1,
      estimated_duration_min: profile.session_duration,
      exercises,
    });
  }

  // Build week 1 only — step 4 expands to full mesocycle.
  const weeks: ProgramWeek[] = [{
    week_number: 1,
    is_deload: false,
    sessions,
  }];

  const program: GeneratedProgram = {
    program_name: `${profile.primary_goal} ${structure.split[0]?.split ?? 'mixed'} ${structure.mesocycle_weeks}wk`,
    primary_goal: profile.primary_goal,
    mesocycle_weeks: structure.mesocycle_weeks,
    split_name: structure.split[0]?.split ?? 'mixed',
    periodization_model: structure.progression_model,
    weeks,
  };

  return { program, caveats };
}
