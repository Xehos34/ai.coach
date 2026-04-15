// Deterministic split-selection table.
// Maps (training_frequency × experience × primary_goal) → ordered SessionTemplate array.
// No LLM. Pure lookup with tiebreaker rules — see rules table below.
//
// Design note: templates name *movement patterns*, not specific exercises.
// The exercise-picker (Stream D Step 3) resolves patterns to concrete exercises
// given the user's equipment and whitelist. This keeps the split table small
// and equipment-agnostic.

import type { Experience, Goal } from '../rubric/types.ts';

// Supported split names (closed set).
export type SplitName =
  | 'full_body'
  | 'upper_lower'
  | 'push_pull'
  | 'push_pull_legs'
  | 'bro_split';

// A single training session template.
export interface SessionTemplate {
  name: string;                      // e.g. "Full Body A", "Push", "Upper"
  split: SplitName;
  muscle_emphasis: string[];         // primary muscles hit this session
  movement_patterns: string[];       // ordered movement pattern list
}

// ---------------------------------------------------------------------------
// Session template definitions
// ---------------------------------------------------------------------------

const FULL_BODY_A: SessionTemplate = {
  name: 'Full Body A',
  split: 'full_body',
  muscle_emphasis: ['quads', 'chest', 'back', 'core'],
  movement_patterns: ['knee_dominant', 'horizontal_push', 'horizontal_pull', 'core'],
};

const FULL_BODY_B: SessionTemplate = {
  name: 'Full Body B',
  split: 'full_body',
  muscle_emphasis: ['hamstrings', 'glutes', 'shoulders', 'back'],
  movement_patterns: ['hinge', 'vertical_push', 'vertical_pull', 'core'],
};

const FULL_BODY_STRENGTH: SessionTemplate = {
  name: 'Full Body Strength',
  split: 'full_body',
  muscle_emphasis: ['quads', 'chest', 'back', 'hamstrings'],
  movement_patterns: ['knee_dominant', 'horizontal_push', 'hinge', 'horizontal_pull'],
};

// UL4 session templates — 6 slots each, structured so every major muscle
// (chest/back/quads/hams/glutes/shoulders/biceps/triceps) hits freq=2/week
// and can reach advanced-MEV via primary + 0.5x secondary credit.
const UPPER_A: SessionTemplate = {
  name: 'Upper A',
  split: 'upper_lower',
  muscle_emphasis: ['chest', 'back', 'shoulders', 'triceps', 'side_delts'],
  movement_patterns: [
    'horizontal_push',    // chest compound (triceps/shoulders secondary)
    'horizontal_pull',    // back compound (biceps/rear_delts secondary)
    'vertical_push',      // shoulders compound (triceps secondary)
    'shoulder_iso',       // side/rear delt direct
    'tricep_iso',         // triceps direct
    'rear_delt_iso',      // postural / shoulder health
  ],
};

const UPPER_B: SessionTemplate = {
  name: 'Upper B',
  split: 'upper_lower',
  muscle_emphasis: ['back', 'chest', 'triceps', 'biceps', 'side_delts'],
  movement_patterns: [
    'vertical_pull',      // back compound (biceps secondary)
    'incline_push',       // upper chest (triceps/shoulders secondary)
    'close_grip_push',    // tricep compound
    'lateral_raise',      // side delt direct
    'bicep_iso',          // biceps direct
    'cable_fly',          // chest accessory for MEV
  ],
};

const LOWER_A: SessionTemplate = {
  name: 'Lower A',
  split: 'upper_lower',
  muscle_emphasis: ['quads', 'glutes', 'hamstrings', 'core'],
  movement_patterns: [
    'knee_dominant',      // primary quad compound (squat)
    'hinge',              // hamstring compound (RDL)
    'leg_press',          // quad accessory for MEV
    'calf_raise',
    'core',
  ],
};

const LOWER_B: SessionTemplate = {
  name: 'Lower B',
  split: 'upper_lower',
  muscle_emphasis: ['glutes', 'quads', 'hamstrings', 'calves'],
  movement_patterns: [
    'hip_thrust',         // glute compound
    'knee_dominant',      // second quad session
    'knee_flexion',       // hamstring direct
    'leg_press',          // quad accessory
    'calf_raise',
    'core',
  ],
};

const WEAK_POINT: SessionTemplate = {
  name: 'Weak Point',
  split: 'upper_lower',
  muscle_emphasis: ['rear_delts', 'side_delts', 'biceps', 'triceps', 'calves'],
  // close_grip_push is a compound tricep movement — keeps accessory intent while
  // guaranteeing G02 (every session has ≥1 compound) after the 04-06 pivot.
  movement_patterns: ['close_grip_push', 'rear_delt_iso', 'lateral_raise', 'bicep_iso', 'tricep_iso', 'calf_raise'],
};

const PUSH_A: SessionTemplate = {
  name: 'Push A',
  split: 'push_pull',
  muscle_emphasis: ['chest', 'shoulders', 'triceps'],
  movement_patterns: ['horizontal_push', 'vertical_push', 'shoulder_iso', 'tricep_iso'],
};

const PULL_A: SessionTemplate = {
  name: 'Pull A',
  split: 'push_pull',
  muscle_emphasis: ['back', 'biceps', 'rear_delts'],
  movement_patterns: ['vertical_pull', 'horizontal_pull', 'rear_delt_iso', 'bicep_iso'],
};

const LEGS_A: SessionTemplate = {
  name: 'Legs A',
  split: 'push_pull',
  muscle_emphasis: ['quads', 'hamstrings', 'glutes', 'calves'],
  movement_patterns: ['knee_dominant', 'hinge', 'hip_thrust', 'calf_raise'],
};

// PPL — 6 days
const PPL_PUSH_A: SessionTemplate = {
  name: 'Push A',
  split: 'push_pull_legs',
  muscle_emphasis: ['chest', 'shoulders', 'triceps'],
  movement_patterns: ['horizontal_push', 'incline_push', 'vertical_push', 'tricep_iso'],
};

const PPL_PULL_A: SessionTemplate = {
  name: 'Pull A',
  split: 'push_pull_legs',
  muscle_emphasis: ['back', 'lats', 'biceps'],
  movement_patterns: ['vertical_pull', 'horizontal_pull', 'rear_delt_iso', 'bicep_iso'],
};

const PPL_LEGS_A: SessionTemplate = {
  name: 'Legs A',
  split: 'push_pull_legs',
  muscle_emphasis: ['quads', 'glutes', 'calves', 'core'],
  movement_patterns: ['knee_dominant', 'hip_thrust', 'calf_raise', 'core'],
};

const PPL_PUSH_B: SessionTemplate = {
  name: 'Push B',
  split: 'push_pull_legs',
  muscle_emphasis: ['chest', 'side_delts', 'triceps'],
  movement_patterns: ['incline_push', 'lateral_raise', 'cable_fly', 'tricep_iso'],
};

const PPL_PULL_B: SessionTemplate = {
  name: 'Pull B',
  split: 'push_pull_legs',
  muscle_emphasis: ['back', 'biceps', 'rear_delts'],
  movement_patterns: ['horizontal_pull', 'vertical_pull', 'bicep_iso', 'rear_delt_iso'],
};

const PPL_LEGS_B: SessionTemplate = {
  name: 'Legs B',
  split: 'push_pull_legs',
  muscle_emphasis: ['hamstrings', 'glutes', 'quads', 'calves'],
  movement_patterns: ['hinge', 'hip_thrust', 'leg_press', 'calf_raise'],
};

// Bro split — 5 days (advanced hypertrophy opt-in; suboptimal frequency but honored)
const BRO_CHEST: SessionTemplate = {
  name: 'Chest Day',
  split: 'bro_split',
  muscle_emphasis: ['chest', 'triceps'],
  movement_patterns: ['horizontal_push', 'incline_push', 'cable_fly', 'tricep_iso'],
};

const BRO_BACK: SessionTemplate = {
  name: 'Back Day',
  split: 'bro_split',
  muscle_emphasis: ['back', 'lats', 'rear_delts', 'biceps'],
  movement_patterns: ['vertical_pull', 'horizontal_pull', 'rear_delt_iso', 'bicep_iso'],
};

const BRO_SHOULDERS: SessionTemplate = {
  name: 'Shoulders Day',
  split: 'bro_split',
  muscle_emphasis: ['shoulders', 'side_delts', 'rear_delts', 'traps'],
  movement_patterns: ['vertical_push', 'lateral_raise', 'rear_delt_iso', 'shrug'],
};

const BRO_LEGS: SessionTemplate = {
  name: 'Legs Day',
  split: 'bro_split',
  muscle_emphasis: ['quads', 'hamstrings', 'glutes', 'calves'],
  movement_patterns: ['knee_dominant', 'hinge', 'hip_thrust', 'calf_raise'],
};

const BRO_ARMS: SessionTemplate = {
  name: 'Arms Day',
  split: 'bro_split',
  muscle_emphasis: ['biceps', 'triceps', 'forearms'],
  movement_patterns: ['bicep_iso', 'tricep_iso', 'hammer_curl', 'forearm_iso'],
};

// ---------------------------------------------------------------------------
// Rules table
// ---------------------------------------------------------------------------
// Freq | Experience      | Goal                 | Split → sessions
// -----+-----------------+----------------------+-----------------------------
//  2   | any             | any                  | full_body × 2
//  3   | beginner        | any                  | full_body × 3
//  3   | intermediate+   | hypertrophy/fat      | push_pull × 3 (PPL cadence)
//  3   | intermediate+   | strength/other       | full_body × 3 (compound-heavy)
//  4   | any             | any                  | upper_lower × 4 (UL-UL)
//  5   | beginner/inter  | any                  | upper_lower × 4 + weak-point
//  5   | advanced        | hypertrophy          | bro_split × 5
//  6   | intermediate+   | hypertrophy          | push_pull_legs × 6
//  6   | any             | strength/other       | upper_lower × 4 + lower × 2 (double wave)
//
// 'unsure' experience always folds to 'beginner' (conservative default).

type FreqKey = 2 | 3 | 4 | 5 | 6;

function resolveExp(experience: Experience): 'beginner' | 'intermediate' | 'advanced' {
  return experience === 'unsure' ? 'beginner' : experience;
}

function isHypertrophyGoal(goal: Goal): boolean {
  return goal === 'build_muscle' || goal === 'lose_fat';
}

function isStrengthGoal(goal: Goal): boolean {
  return goal === 'build_strength';
}

// Pre-built template arrays for each rule row.
const SPLITS: Record<string, SessionTemplate[]> = {
  // freq 2
  'fb2':          [FULL_BODY_A, FULL_BODY_B],
  // freq 3 — full body
  'fb3':          [FULL_BODY_A, FULL_BODY_B, FULL_BODY_A],
  'fb3_strength': [FULL_BODY_STRENGTH, FULL_BODY_A, FULL_BODY_STRENGTH],
  // freq 3 — push/pull/legs
  'pp3':          [PUSH_A, PULL_A, LEGS_A],
  // freq 4 — upper/lower
  'ul4':          [UPPER_A, LOWER_A, UPPER_B, LOWER_B],
  // freq 5 — upper/lower + weak-point
  'ul5':          [UPPER_A, LOWER_A, UPPER_B, LOWER_B, WEAK_POINT],
  // freq 5 — bro split (advanced hypertrophy only)
  'bro5':         [BRO_CHEST, BRO_BACK, BRO_SHOULDERS, BRO_LEGS, BRO_ARMS],
  // freq 6 — PPL
  'ppl6':         [PPL_PUSH_A, PPL_PULL_A, PPL_LEGS_A, PPL_PUSH_B, PPL_PULL_B, PPL_LEGS_B],
  // freq 6 — upper/lower double-wave (strength)
  'ul6':          [UPPER_A, LOWER_A, UPPER_B, LOWER_B, UPPER_A, LOWER_A],
};

/**
 * Returns an ordered array of `frequency` session templates for the given
 * (frequency, experience, goal) combination.
 *
 * Guaranteed to return exactly `frequency` elements for supported frequencies (2..6).
 * Falls back to full_body for any unknown combination.
 */
export function splitFor(
  frequency: number,
  experience: Experience,
  goal: Goal,
): SessionTemplate[] {
  const exp = resolveExp(experience);
  const freq = Math.round(frequency) as FreqKey;

  switch (freq) {
    case 2:
      return SPLITS['fb2'];

    case 3:
      if (exp === 'beginner') return SPLITS['fb3'];
      if (isHypertrophyGoal(goal)) return SPLITS['pp3'];
      if (isStrengthGoal(goal)) return SPLITS['fb3_strength'];
      return SPLITS['fb3'];

    case 4:
      return SPLITS['ul4'];

    case 5:
      if (exp === 'advanced' && isHypertrophyGoal(goal)) return SPLITS['bro5'];
      return SPLITS['ul5'];

    case 6:
      if (exp !== 'beginner' && isHypertrophyGoal(goal)) return SPLITS['ppl6'];
      return SPLITS['ul6'];

    default:
      // Unsupported frequency — safe full_body fallback repeated to requested count.
      // Clamp between 1..7 to avoid degenerate outputs.
      {
        const count = Math.max(1, Math.min(7, Math.round(frequency)));
        const templates: SessionTemplate[] = [];
        const pool = [FULL_BODY_A, FULL_BODY_B];
        for (let i = 0; i < count; i++) templates.push(pool[i % pool.length]);
        return templates;
      }
  }
}

export const SUPPORTED_FREQUENCIES: FreqKey[] = [2, 3, 4, 5, 6];
