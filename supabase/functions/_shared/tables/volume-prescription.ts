// Deterministic volume prescription table.
// Keyed on (muscle_primary, experience, primary_goal, week_number) → {sets, reps_low, reps_high, rir}.
// Sources: Israetel RP landmarks, Helms 2014/2018, Schoenfeld 2017.
//
// Design intent: replaces the MEV/MRV clamp math in step-04 with a direct table lookup.
// The table prescribes PER-EXERCISE sets, not total weekly sets.
// Week progression follows a 6-week meso pattern:
//   weeks 1-2: baseline sets
//   week 3:    +1 set (accumulation)
//   week 4:    deload (sets × 0.6, floor 1)
//   week 5-6:  baseline+1 (resume accumulated)

import type { Muscle, Experience, Goal } from '../rubric/types.ts';

export interface VolumePrescription {
  sets: number;
  reps_low: number;
  reps_high: number;
  rir: number;
}

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type GoalCategory = 'build_muscle' | 'build_strength' | 'lose_fat' | 'general_health' | 'build_stamina';

// Base prescription rows (week 1 baseline for non-deload).
// Category: 'compound' = compound_primary or compound_secondary; 'isolation' = isolation.
interface BaseRow {
  muscle: Muscle;
  experience: ExperienceLevel;
  goal: GoalCategory;
  compound_sets: number;
  isolation_sets: number;
  reps_low: number;
  reps_high: number;
  rir: number;
}

// Helper: build rows for all muscles sharing the same rep/rir profile.
function hypertrophyRows(
  muscles: Muscle[],
  exp: ExperienceLevel,
  compoundSets: number,
  isolationSets: number,
  repsLow: number,
  repsHigh: number,
  rir: number,
): BaseRow[] {
  return muscles.flatMap((m) => [
    { muscle: m, experience: exp, goal: 'build_muscle' as GoalCategory,
      compound_sets: compoundSets, isolation_sets: isolationSets,
      reps_low: repsLow, reps_high: repsHigh, rir },
    { muscle: m, experience: exp, goal: 'lose_fat' as GoalCategory,
      compound_sets: Math.max(1, Math.ceil(compoundSets * 0.9)),
      isolation_sets: Math.max(1, Math.ceil(isolationSets * 0.9)),
      reps_low: repsLow, reps_high: repsHigh, rir },
  ]);
}

function strengthRows(
  muscles: Muscle[],
  exp: ExperienceLevel,
): BaseRow[] {
  return muscles.map((m) => ({
    muscle: m,
    experience: exp,
    goal: 'build_strength' as GoalCategory,
    compound_sets: 5,
    isolation_sets: 3,
    reps_low: 3,
    reps_high: 5,
    rir: 1,
  }));
}

function healthRows(
  muscles: Muscle[],
  exp: ExperienceLevel,
): BaseRow[] {
  return muscles.map((m) => ({
    muscle: m,
    experience: exp,
    goal: 'general_health' as GoalCategory,
    compound_sets: 2,
    isolation_sets: 2,
    reps_low: 8,
    reps_high: 12,
    rir: 3,
  }));
}

function staminaRows(
  muscles: Muscle[],
  exp: ExperienceLevel,
): BaseRow[] {
  return muscles.map((m) => ({
    muscle: m,
    experience: exp,
    goal: 'build_stamina' as GoalCategory,
    compound_sets: 3,
    isolation_sets: 2,
    reps_low: 12,
    reps_high: 20,
    rir: 1,
  }));
}

// All muscles in the vocabulary.
const ALL_MUSCLES: Muscle[] = [
  'chest', 'back', 'lats', 'upper_back', 'traps',
  'quads', 'hamstrings', 'glutes', 'calves',
  'shoulders', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms',
  'core', 'abs', 'lower_back',
];

// ---------- BUILD_MUSCLE / LOSE_FAT (hypertrophy template) ----------

const HYPERTROPHY_BASE: BaseRow[] = [
  // Beginner: MEV-anchored, 2 sets per exercise, 8-12 reps, RIR 2-3
  ...hypertrophyRows(ALL_MUSCLES, 'beginner', 2, 2, 8, 12, 3),

  // Intermediate: MAV-anchored, 3 sets per exercise, 8-12 reps, RIR 1-2
  ...hypertrophyRows(ALL_MUSCLES, 'intermediate', 3, 3, 8, 12, 2),

  // Advanced: MAV+, 3-4 sets per exercise, 6-12 reps, RIR 1-2
  // Compounds get 4 sets; isolations 3.
  ...hypertrophyRows(['chest', 'back', 'lats', 'upper_back', 'quads', 'hamstrings', 'glutes', 'shoulders'],
    'advanced', 4, 3, 6, 12, 1),
  ...hypertrophyRows(['traps', 'calves', 'side_delts', 'rear_delts', 'biceps', 'triceps',
    'forearms', 'core', 'abs', 'lower_back'],
    'advanced', 3, 3, 8, 12, 2),
];

// ---------- STRENGTH ----------

const STRENGTH_BASE: BaseRow[] = [
  ...strengthRows(ALL_MUSCLES, 'beginner'),
  ...strengthRows(ALL_MUSCLES, 'intermediate'),
  ...strengthRows(ALL_MUSCLES, 'advanced'),
];

// ---------- GENERAL_HEALTH ----------

const HEALTH_BASE: BaseRow[] = [
  ...healthRows(ALL_MUSCLES, 'beginner'),
  ...healthRows(ALL_MUSCLES, 'intermediate'),
  ...healthRows(ALL_MUSCLES, 'advanced'),
];

// ---------- BUILD_STAMINA ----------

const STAMINA_BASE: BaseRow[] = [
  ...staminaRows(ALL_MUSCLES, 'beginner'),
  ...staminaRows(ALL_MUSCLES, 'intermediate'),
  ...staminaRows(ALL_MUSCLES, 'advanced'),
];

const ALL_BASE_ROWS: BaseRow[] = [
  ...HYPERTROPHY_BASE,
  ...STRENGTH_BASE,
  ...HEALTH_BASE,
  ...STAMINA_BASE,
];

// Build an index for fast lookup.
type LookupKey = string; // `${muscle}|${experience}|${goal}`

function makeKey(muscle: Muscle, experience: ExperienceLevel, goal: GoalCategory): LookupKey {
  return `${muscle}|${experience}|${goal}`;
}

const LOOKUP = new Map<LookupKey, BaseRow>();
for (const row of ALL_BASE_ROWS) {
  LOOKUP.set(makeKey(row.muscle, row.experience, row.goal), row);
}

// Deload scale factor: week 4 = 60% volume (RP deload protocol: ~40% drop).
const DELOAD_FACTOR = 0.6;

// Week-based set modifier relative to baseline:
// wk1: 0, wk2: 0, wk3: +1, wk4: deload, wk5: +1, wk6: +1
function setDelta(weekNumber: number, isDeload: boolean): number {
  if (isDeload) return 0; // deload factor applied separately
  if (weekNumber <= 2) return 0;
  return 1; // weeks 3-6 (non-deload) get +1 set on compounds
}

/**
 * Returns volume prescription for (muscle, experience, goal, weekNumber).
 * isDeload: whether this week is a deload week (handled by caller from StructureDecision).
 * isCompound: true for compound_primary/compound_secondary; false for isolation.
 *
 * Falls back to intermediate build_muscle if the combination is not in the table.
 */
export function volumePrescription(
  muscle: Muscle,
  experience: Experience,
  goal: Goal,
  weekNumber: number,
  isDeload: boolean,
  isCompound: boolean,
): VolumePrescription {
  const exp: ExperienceLevel = (experience === 'unsure' ? 'beginner' : experience) as ExperienceLevel;
  const g: GoalCategory = goal as GoalCategory;

  const row = LOOKUP.get(makeKey(muscle, exp, g))
    ?? LOOKUP.get(makeKey(muscle, 'intermediate', 'build_muscle'))
    ?? { muscle, experience: 'intermediate', goal: 'build_muscle',
         compound_sets: 3, isolation_sets: 3, reps_low: 8, reps_high: 12, rir: 2 };

  const baseSets = isCompound ? row.compound_sets : row.isolation_sets;

  let sets: number;
  if (isDeload) {
    sets = Math.max(1, Math.round(baseSets * DELOAD_FACTOR));
  } else {
    const delta = setDelta(weekNumber, false);
    sets = Math.min(7, baseSets + delta); // cap at 7 per G20
  }

  return {
    sets: Math.max(1, sets),
    reps_low: row.reps_low,
    reps_high: row.reps_high,
    rir: row.rir,
  };
}

// Export the raw lookup for tests.
export const VOLUME_PRESCRIPTION_ROWS = ALL_BASE_ROWS;
