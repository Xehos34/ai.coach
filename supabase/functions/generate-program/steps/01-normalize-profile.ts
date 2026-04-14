// Step 1: normalize raw onboarding data → NormalizedProfile.
// Pure function — no I/O, no LLM. Applies defaults, clamps, and vocabulary filters.

import type {
  NormalizedProfile, InjuryTag, Experience, Goal,
} from '../../_shared/rubric/types.ts';
import { INJURY_TAGS } from '../../_shared/tables/injury-tags.ts';

const KNOWN_INJURY: ReadonlySet<string> = new Set(INJURY_TAGS);

const VALID_EXPERIENCES: ReadonlySet<Experience> = new Set([
  'beginner', 'intermediate', 'advanced', 'unsure',
]);

const VALID_GOALS: ReadonlySet<Goal> = new Set([
  'build_muscle', 'lose_fat', 'build_strength', 'build_stamina',
  'relieve_pain', 'athletic_performance', 'general_health',
]);

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function asNumber(v: unknown, fallback: number): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string');
}

function asGoal(v: unknown, fallback: Goal): Goal {
  if (typeof v === 'string' && VALID_GOALS.has(v as Goal)) return v as Goal;
  return fallback;
}

function asExperience(v: unknown): Experience {
  if (typeof v === 'string' && VALID_EXPERIENCES.has(v as Experience)) return v as Experience;
  return 'beginner';
}

function asGender(v: unknown): 'male' | 'female' {
  if (v === 'female') return 'female';
  return 'male';
}

export function normalizeProfile(raw: Record<string, unknown>): NormalizedProfile {
  const user_id = typeof raw.user_id === 'string' ? raw.user_id : 'anon';
  const age = Math.round(clamp(asNumber(raw.age, 30), 14, 90));
  const gender = asGender(raw.gender);
  const weight_kg = clamp(asNumber(raw.weight_kg, 75), 30, 300);
  const height_cm = clamp(asNumber(raw.height_cm, 175), 120, 230);
  const experience = asExperience(raw.experience);
  const primary_goal = asGoal(raw.primary_goal, 'general_health');

  const rawSecondary = asStringArray(raw.secondary_goals)
    .filter((g) => VALID_GOALS.has(g as Goal) && g !== primary_goal) as Goal[];
  const secondary_goals: Goal[] = Array.from(new Set(rawSecondary));

  const training_frequency = Math.round(clamp(asNumber(raw.training_frequency, 3), 2, 6));
  const session_duration = Math.round(clamp(asNumber(raw.session_duration, 60), 20, 180));

  const equipRaw = asStringArray(raw.equipment_access);
  const equipSet = new Set<string>(equipRaw);
  equipSet.add('bodyweight');
  const equipment_access = [...equipSet];

  const injuryRaw = asStringArray(raw.injury_tags);
  const injury_tags: InjuryTag[] = injuryRaw.filter((t) => KNOWN_INJURY.has(t)) as InjuryTag[];

  const exercise_preferences = asStringArray(raw.exercise_preferences);
  const exercise_dislikes = asStringArray(raw.exercise_dislikes);

  // Nutrition: preserve if present, else placeholder (step-06 recomputes authoritative values).
  // Placeholder uses Mifflin-St Jeor + 1.55 activity factor ("moderate") so downstream code sees a finite value.
  const bmr = gender === 'male'
    ? 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
    : 10 * weight_kg + 6.25 * height_cm - 5 * age - 161;
  const activityFactor = 1.55; // moderate default
  const defaultTdee = Math.round(bmr * activityFactor);

  const tdee = asNumber(raw.tdee, defaultTdee);
  const target_calories = asNumber(raw.target_calories, tdee);
  const protein_g = asNumber(raw.protein_g, Math.round(weight_kg * 1.8));
  const fat_g = asNumber(raw.fat_g, Math.round((target_calories * 0.25) / 9));
  const carbs_g = asNumber(
    raw.carbs_g,
    Math.max(0, Math.round((target_calories - protein_g * 4 - fat_g * 9) / 4)),
  );

  return {
    user_id,
    age,
    gender,
    weight_kg,
    height_cm,
    experience,
    primary_goal,
    secondary_goals,
    training_frequency,
    session_duration,
    equipment_access,
    injury_tags,
    exercise_preferences,
    exercise_dislikes,
    tdee,
    target_calories,
    protein_g,
    fat_g,
    carbs_g,
  };
}
