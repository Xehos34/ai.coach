// Step 3: pick exercises per session.
// - Pre-filters whitelist by equipment availability + injury contraindications (pure).
// - Calls LLM (EASY tier) once per session with narrowed candidate list.
// - Validates LLM output; substitutes highest-ranked alternative for any bogus id.

import type {
  NormalizedProfile, GeneratedProgram, ProgramExercise, ProgramSession, ProgramWeek,
  Muscle, ExerciseCategory,
} from '../../_shared/rubric/types.ts';
import { contraindicationFor } from '../../_shared/tables/contraindications.ts';
import type { StructureDecision } from './02-select-structure.ts';
import type { Transport } from '../../_shared/llm/transport.ts';
import { extractJson } from '../../_shared/llm/transport.ts';

// DB exercise row shape. Keep minimal — only what the picker needs.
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

interface PickSlotsResponse {
  slots: Array<{ slot_index: number; exercise_id: string }>;
}

const MAX_CANDIDATES_PER_SLOT = 30;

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

// Given a session's movement patterns + emphasis muscles, return a ranked candidate list.
function candidatesForSession(
  narrowed: Exercise[],
  patterns: string[],
  emphasis: string[],
): Exercise[] {
  const patternSet = new Set(patterns);
  const emphasisSet = new Set(emphasis);
  // Score: +10 if pattern matches, +5 if primary muscle matches emphasis, + rank.
  const scored = narrowed.map((ex) => {
    let score = ex.rank ?? 0;
    if (patternSet.has(ex.movement_pattern)) score += 10;
    if (emphasisSet.has(ex.muscle_primary)) score += 5;
    return { ex, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, MAX_CANDIDATES_PER_SLOT).map((s) => s.ex);
}

function buildPrompt(
  sessionIndex: number,
  sessionName: string,
  emphasis: string[],
  patterns: string[],
  candidates: Exercise[],
  slotsNeeded: number,
  profile: NormalizedProfile,
): string {
  const injuries = profile.injury_tags.length === 0 ? 'none' : profile.injury_tags.join(', ');
  const candidateLines = candidates.map((c) =>
    `- ${c.id} (${c.name}) — ${c.muscle_primary}, ${c.movement_pattern}, ${c.category}, equipment: ${c.equipment_required.join('+')}`,
  ).join('\n');
  return [
    `Pick exercises for session ${sessionIndex + 1}: ${sessionName}.`,
    `User: ${profile.experience} lifter, goal=${profile.primary_goal}, injuries=${injuries}.`,
    `Emphasis muscles: ${emphasis.join(', ')}`,
    `Target movement patterns (in order): ${patterns.join(', ')}`,
    `Slots to fill: ${slotsNeeded}`,
    ``,
    `Candidates (id name muscle pattern category equipment):`,
    candidateLines,
    ``,
    `Return JSON {"slots":[{"slot_index":0,"exercise_id":"..."},...]} with exactly ${slotsNeeded} slots.`,
    `slot_index i MUST correspond to movement_pattern position i in the target list.`,
    `Pick only exercise_ids from the candidates list above.`,
  ].join('\n');
}

export async function pickExercises(
  structure: StructureDecision,
  profile: NormalizedProfile,
  whitelist: Exercise[],
  transport: Transport,
): Promise<{ program: GeneratedProgram; caveats: string[] }> {
  const caveats: string[] = [];
  const narrowed = narrowWhitelist(whitelist, profile);
  const narrowedById = new Map(narrowed.map((e) => [e.id, e]));

  const sessions: ProgramSession[] = [];

  for (let i = 0; i < structure.split.length; i++) {
    const tmpl = structure.split[i];
    const patterns = tmpl.movement_patterns;
    const slotsNeeded = patterns.length;
    const candidates = candidatesForSession(narrowed, patterns, tmpl.muscle_emphasis);

    let picks: Array<{ slot_index: number; exercise_id: string }> = [];
    if (candidates.length === 0) {
      // No viable candidates — skip LLM, fill with empty slots (repair/rerun will catch).
      caveats.push(`Session ${i + 1} (${tmpl.name}): no viable candidates after narrowing`);
    } else {
      try {
        const result = await transport<PickSlotsResponse>(
          {
            prompt: buildPrompt(i, tmpl.name, tmpl.muscle_emphasis, patterns, candidates, slotsNeeded, profile),
            tier: 'EASY',
            temperature: 0,
            maxTokens: 1500,
          },
          (raw) => extractJson<PickSlotsResponse>(raw),
        );
        picks = result.parsed.slots ?? [];
      } catch (err) {
        caveats.push(`Session ${i + 1} transport failed: ${(err as Error).message}; falling back to top candidates`);
      }
    }

    const candidateIds = new Set(candidates.map((c) => c.id));
    const exercises: ProgramExercise[] = [];
    const usedInSession = new Set<string>();

    // Given a desired pattern, return the highest-ranked candidate not yet used this session.
    const freshAlt = (desiredPattern: string): Exercise | undefined => {
      return candidates.find((c) => c.movement_pattern === desiredPattern && !usedInSession.has(c.id))
        ?? candidates.find((c) => !usedInSession.has(c.id));
    };

    for (let slot = 0; slot < slotsNeeded; slot++) {
      const desiredPattern = patterns[slot];
      let pickEntry = picks.find((p) => p.slot_index === slot);
      let chosen: Exercise | undefined;

      if (pickEntry) {
        const id = pickEntry.exercise_id;
        if (narrowedById.has(id) && candidateIds.has(id) && !usedInSession.has(id)) {
          chosen = narrowedById.get(id)!;
        } else {
          // Substitution fallback — skip duplicates, prefer pattern match.
          const alt = freshAlt(desiredPattern);
          if (alt) {
            chosen = alt;
            const reason = usedInSession.has(id) ? 'duplicate' : 'not in whitelist';
            caveats.push(`Session ${i + 1} slot ${slot}: substituted ${id} → ${alt.id} (${reason})`);
          }
        }
      } else {
        const alt = freshAlt(desiredPattern);
        if (alt) chosen = alt;
      }

      if (!chosen) continue; // no viable candidate; skip
      usedInSession.add(chosen.id);

      exercises.push({
        exercise_id: chosen.id,
        exercise_name: chosen.name,
        muscle_primary: chosen.muscle_primary,
        muscle_secondary: chosen.muscle_secondary ?? [],
        equipment_required: chosen.equipment_required.slice(),
        category: chosen.category,
        movement_pattern: chosen.movement_pattern,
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

  // Build week 1 only at this stage — step 4 expands to full mesocycle.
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
