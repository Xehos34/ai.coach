// Tests for prescribeLoad — RIR cue vs load_pct branching, Epley-reverse math, purity.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { prescribeLoad } from './05-prescribe-load.ts';
import type { GeneratedProgram, NormalizedProfile, ProgramExercise } from '../../_shared/rubric/types.ts';

function mkExercise(id: string, overrides: Partial<ProgramExercise> = {}): ProgramExercise {
  return {
    exercise_id: id,
    exercise_name: id,
    muscle_primary: 'chest',
    muscle_secondary: [],
    equipment_required: ['barbell'],
    category: 'compound_primary',
    movement_pattern: 'horizontal_push',
    sets: 4,
    reps_low: 6,
    reps_high: 10,
    rir: 2,
    rest_sec: 180,
    ...overrides,
  };
}

function mkProgram(): GeneratedProgram {
  return {
    program_name: 't',
    primary_goal: 'build_muscle',
    mesocycle_weeks: 1,
    split_name: 'ul4',
    periodization_model: 'linear',
    weeks: [{
      week_number: 1,
      is_deload: false,
      sessions: [{
        week_number: 1,
        session_number: 1,
        estimated_duration_min: 60,
        exercises: [mkExercise('bench')],
      }],
    }],
  };
}

function profile(overrides: Record<string, unknown> = {}): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u', age: 30, gender: 'male', weight_kg: 80, height_cm: 180,
    experience: 'intermediate', primary_goal: 'build_muscle',
    training_frequency: 4, session_duration: 60,
    equipment_access: ['barbell'], injury_tags: [],
    ...overrides,
  });
}

Deno.test('prescribeLoad: no training_maxes → subjective RIR cue, no load_pct', () => {
  const p = mkProgram();
  const prof = profile({});
  const out = prescribeLoad(p, prof);
  const ex = out.weeks[0].sessions[0].exercises[0] as ProgramExercise & { load_pct?: number; load_cue?: string };
  assertEquals(ex.load_pct, undefined);
  assert(typeof ex.load_cue === 'string');
  assert(ex.load_cue!.length > 0);
});

Deno.test('prescribeLoad: with training_maxes → load_pct derived from Epley-reverse', () => {
  const p = mkProgram();
  const prof = { ...profile({}), training_maxes: { bench: 100 } } as NormalizedProfile & { training_maxes: Record<string, number> };
  const out = prescribeLoad(p, prof);
  const ex = out.weeks[0].sessions[0].exercises[0] as ProgramExercise & { load_pct?: number };
  // reps_low=6, reps_high=10, rir=2. Use midpoint 8 reps: 100 / (1 + 8/30 + 2*0.0333)
  // = 100 / (1 + 0.2667 + 0.0666) = 100 / 1.3333 = 75
  assert(typeof ex.load_pct === 'number');
  assert(ex.load_pct! > 60 && ex.load_pct! < 85, `load_pct=${ex.load_pct}`);
});

Deno.test('prescribeLoad: pure — same input twice → deep equal output', () => {
  const p = mkProgram();
  const prof = profile({});
  const a = prescribeLoad(p, prof);
  const b = prescribeLoad(p, prof);
  assertEquals(a, b);
});
