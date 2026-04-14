// Tests for selectStructure — deterministic split + meso + deload + progression model.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { selectStructure } from './02-select-structure.ts';
import type { NormalizedProfile } from '../../_shared/rubric/types.ts';

function profile(overrides: Record<string, unknown>): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u',
    age: 30,
    gender: 'male',
    weight_kg: 80,
    height_cm: 180,
    experience: 'intermediate',
    primary_goal: 'build_muscle',
    training_frequency: 4,
    session_duration: 60,
    equipment_access: ['barbell', 'dumbbells'],
    injury_tags: [],
    ...overrides,
  });
}

Deno.test('selectStructure: beginner + hypertrophy + freq=3 + weeks=4 → linear, full_body, deload_week=4', () => {
  const p = profile({ experience: 'beginner', primary_goal: 'build_muscle', training_frequency: 3 });
  const s = selectStructure(p, { mesocycle_weeks: 4 });
  assertEquals(s.progression_model, 'linear');
  assertEquals(s.split[0].split, 'full_body');
  assertEquals(s.mesocycle_weeks, 4);
  assertEquals(s.deload_week, 4); // min(6, max(4, 4-1=3)) = 4
});

Deno.test('selectStructure: intermediate + hypertrophy + freq=5 → dup', () => {
  const p = profile({ experience: 'intermediate', primary_goal: 'build_muscle', training_frequency: 5 });
  const s = selectStructure(p);
  assertEquals(s.progression_model, 'dup');
});

Deno.test('selectStructure: advanced + strength + freq=4 → block', () => {
  const p = profile({ experience: 'advanced', primary_goal: 'build_strength', training_frequency: 4 });
  const s = selectStructure(p);
  assertEquals(s.progression_model, 'block');
});

Deno.test('selectStructure: deload_week in [4..6] for meso ≥4', () => {
  // meso=4 → min(6, max(4, 3)) = 4
  assertEquals(selectStructure(profile({}), { mesocycle_weeks: 4 }).deload_week, 4);
  // meso=5 → min(6, max(4, 4)) = 4
  assertEquals(selectStructure(profile({}), { mesocycle_weeks: 5 }).deload_week, 4);
  // meso=6 → min(6, max(4, 5)) = 5
  assertEquals(selectStructure(profile({}), { mesocycle_weeks: 6 }).deload_week, 5);
  // meso=7 → min(6, max(4, 6)) = 6
  assertEquals(selectStructure(profile({}), { mesocycle_weeks: 7 }).deload_week, 6);
  // meso=8 → min(6, max(4, 7)) = 6
  assertEquals(selectStructure(profile({}), { mesocycle_weeks: 8 }).deload_week, 6);
});

Deno.test('selectStructure: mesocycle < 4 → deload_week=null', () => {
  const s = selectStructure(profile({}), { mesocycle_weeks: 3 });
  assertEquals(s.deload_week, null);
});

Deno.test('selectStructure: split length equals training_frequency', () => {
  for (const freq of [2, 3, 4, 5, 6]) {
    const s = selectStructure(profile({ training_frequency: freq }));
    assertEquals(s.split.length, freq, `freq=${freq}`);
  }
});

Deno.test('selectStructure: result shape', () => {
  const s = selectStructure(profile({}));
  assert(Array.isArray(s.split));
  assert(typeof s.mesocycle_weeks === 'number');
  assert(s.deload_week === null || typeof s.deload_week === 'number');
  assert(['linear', 'dup', 'block'].includes(s.progression_model));
});

Deno.test('selectStructure: default mesocycle_weeks is 6', () => {
  const s = selectStructure(profile({}));
  assertEquals(s.mesocycle_weeks, 6);
});
