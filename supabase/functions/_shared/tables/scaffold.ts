// Rep/rest/RIR scaffold keyed by (goal bucket, exercise_category, week_in_mesocycle).
// Sources: NSCA Essentials of Strength Training, Helms 2014/2018, Grgic rest-interval reviews.

import type { ExerciseCategory, Goal } from '../rubric/types.ts';

export type GoalBucket = 'hypertrophy' | 'strength' | 'endurance' | 'general_health';

export interface ScaffoldRow {
  goal: GoalBucket;
  category: ExerciseCategory;
  sets: number;
  reps_low: number;
  reps_high: number;
  rir: number;
  rest_sec: number;
}

export function goalBucket(g: Goal): GoalBucket {
  if (g === 'build_muscle' || g === 'lose_fat') return 'hypertrophy';
  if (g === 'build_strength') return 'strength';
  if (g === 'build_stamina') return 'endurance';
  return 'general_health';
}

// Base week (week 1 of meso). Progression across weeks applied by Stream B5.
const ROWS: ScaffoldRow[] = [
  // Hypertrophy
  { goal: 'hypertrophy', category: 'compound_primary',   sets: 4, reps_low: 6,  reps_high: 10, rir: 2, rest_sec: 180 },
  { goal: 'hypertrophy', category: 'compound_secondary', sets: 3, reps_low: 8,  reps_high: 12, rir: 2, rest_sec: 120 },
  { goal: 'hypertrophy', category: 'isolation',          sets: 3, reps_low: 10, reps_high: 15, rir: 1, rest_sec: 75  },
  // Strength
  { goal: 'strength', category: 'compound_primary',   sets: 5, reps_low: 3, reps_high: 5,  rir: 2, rest_sec: 240 },
  { goal: 'strength', category: 'compound_secondary', sets: 4, reps_low: 5, reps_high: 8,  rir: 2, rest_sec: 180 },
  { goal: 'strength', category: 'isolation',          sets: 3, reps_low: 8, reps_high: 12, rir: 1, rest_sec: 90  },
  // Endurance
  { goal: 'endurance', category: 'compound_primary',   sets: 3, reps_low: 12, reps_high: 15, rir: 2, rest_sec: 90 },
  { goal: 'endurance', category: 'compound_secondary', sets: 3, reps_low: 12, reps_high: 20, rir: 1, rest_sec: 60 },
  { goal: 'endurance', category: 'isolation',          sets: 2, reps_low: 15, reps_high: 25, rir: 1, rest_sec: 45 },
  // General health
  { goal: 'general_health', category: 'compound_primary',   sets: 3, reps_low: 8,  reps_high: 12, rir: 3, rest_sec: 120 },
  { goal: 'general_health', category: 'compound_secondary', sets: 3, reps_low: 8,  reps_high: 12, rir: 3, rest_sec: 90 },
  { goal: 'general_health', category: 'isolation',          sets: 2, reps_low: 10, reps_high: 15, rir: 2, rest_sec: 60 },
];

export function scaffoldFor(goal: Goal, category: ExerciseCategory): ScaffoldRow {
  const b = goalBucket(goal);
  const row = ROWS.find((r) => r.goal === b && r.category === category);
  if (row) return row;
  return { goal: b, category, sets: 3, reps_low: 8, reps_high: 12, rir: 2, rest_sec: 90 };
}

// Expected rep range for a goal — used by G08.
export function repRangeFor(goal: Goal, category: ExerciseCategory): { low: number; high: number } {
  const r = scaffoldFor(goal, category);
  return { low: r.reps_low, high: r.reps_high };
}

// Expected rest band keyed by rep range — used by G12.
// Compound heavy low-rep → longer rest; isolation high-rep → shorter.
export function expectedRestBand(repsLow: number, repsHigh: number, category: ExerciseCategory): { min: number; max: number } {
  const avg = (repsLow + repsHigh) / 2;
  if (category === 'isolation') {
    if (avg >= 15) return { min: 30, max: 75 };
    if (avg >= 10) return { min: 45, max: 120 };
    return { min: 60, max: 150 };
  }
  // compounds
  if (avg <= 5) return { min: 180, max: 300 };
  if (avg <= 8) return { min: 120, max: 240 };
  if (avg <= 12) return { min: 90, max: 180 };
  return { min: 60, max: 120 };
}

export const SCAFFOLD_ROWS = ROWS;
