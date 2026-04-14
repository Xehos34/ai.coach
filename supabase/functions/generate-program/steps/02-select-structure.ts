// Step 2: deterministic structure selection — split, mesocycle length, deload week, progression model.
// Pure. No LLM. Consumes tables/split-selection + inline (experience × goal) → model rules.

import type { NormalizedProfile, Experience, Goal } from '../../_shared/rubric/types.ts';
import { splitFor, type SessionTemplate } from '../../_shared/tables/split-selection.ts';
import type { ProgressionModel } from '../../_shared/tables/progression.ts';

export interface StructureDecision {
  split: SessionTemplate[];
  mesocycle_weeks: number;
  deload_week: number | null;
  progression_model: ProgressionModel;
}

export interface StructureOptions {
  mesocycle_weeks?: number;
}

function resolveExp(exp: Experience): 'beginner' | 'intermediate' | 'advanced' {
  return exp === 'unsure' ? 'beginner' : exp;
}

// (experience × goal) → progression_model
function pickModel(experience: Experience, goal: Goal): ProgressionModel {
  const exp = resolveExp(experience);
  if (exp === 'beginner') return 'linear';
  const isHypertrophy = goal === 'build_muscle' || goal === 'lose_fat';
  const isStrength = goal === 'build_strength';
  if (exp === 'intermediate') {
    if (isHypertrophy) return 'dup';
    if (isStrength) return 'linear';
    return 'linear';
  }
  // advanced
  if (isStrength) return 'block';
  if (isHypertrophy) return 'dup';
  return 'block';
}

function computeDeloadWeek(mesocycle_weeks: number): number | null {
  if (mesocycle_weeks < 4) return null;
  return Math.min(6, Math.max(4, mesocycle_weeks - 1));
}

export function selectStructure(
  profile: NormalizedProfile,
  opts: StructureOptions = {},
): StructureDecision {
  const mesocycle_weeks = opts.mesocycle_weeks ?? 6;
  const split = splitFor(profile.training_frequency, profile.experience, profile.primary_goal);
  return {
    split,
    mesocycle_weeks,
    deload_week: computeDeloadWeek(mesocycle_weeks),
    progression_model: pickModel(profile.experience, profile.primary_goal),
  };
}
