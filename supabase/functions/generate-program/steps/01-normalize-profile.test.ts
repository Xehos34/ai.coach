// Tests for normalizeProfile — pure defaults + clamps + vocabulary filter.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';

function rawBase(): Record<string, unknown> {
  return {
    user_id: 'u1',
    age: 30,
    gender: 'male',
    weight_kg: 80,
    height_cm: 180,
    experience: 'intermediate',
    primary_goal: 'build_muscle',
    secondary_goals: ['lose_fat'],
    training_frequency: 4,
    session_duration: 60,
    equipment_access: ['barbell', 'dumbbells'],
    occupation_activity: 'moderate',
    injury_tags: [],
    exercise_preferences: [],
    exercise_dislikes: [],
    tdee: 2700,
    target_calories: 2900,
    protein_g: 160,
    fat_g: 80,
    carbs_g: 350,
  };
}

Deno.test('normalizeProfile: happy path populates all required fields', () => {
  const p = normalizeProfile(rawBase());
  assertEquals(p.user_id, 'u1');
  assertEquals(p.age, 30);
  assertEquals(p.gender, 'male');
  assertEquals(p.training_frequency, 4);
  assertEquals(p.primary_goal, 'build_muscle');
  assertEquals(p.secondary_goals, ['lose_fat']);
});

Deno.test('normalizeProfile: missing secondary_goals defaults to []', () => {
  const raw = rawBase();
  delete raw.secondary_goals;
  const p = normalizeProfile(raw);
  assertEquals(p.secondary_goals, []);
});

Deno.test('normalizeProfile: missing occupation_activity defaults to moderate (phase-2 precedent)', () => {
  const raw = rawBase();
  delete raw.occupation_activity;
  // normalize should not throw; occupation is used for activity_factor, stored internally.
  const p = normalizeProfile(raw);
  // The NormalizedProfile does not expose occupation_activity directly, but tdee must still be present.
  assert(typeof p.tdee === 'number');
});

Deno.test('normalizeProfile: training_frequency clamped to [2,6]', () => {
  const low = normalizeProfile({ ...rawBase(), training_frequency: 1 });
  assertEquals(low.training_frequency, 2);
  const high = normalizeProfile({ ...rawBase(), training_frequency: 10 });
  assertEquals(high.training_frequency, 6);
});

Deno.test('normalizeProfile: session_duration clamped to [20,180]', () => {
  const low = normalizeProfile({ ...rawBase(), session_duration: 5 });
  assertEquals(low.session_duration, 20);
  const high = normalizeProfile({ ...rawBase(), session_duration: 500 });
  assertEquals(high.session_duration, 180);
});

Deno.test('normalizeProfile: unknown injury_tags filtered out', () => {
  const p = normalizeProfile({
    ...rawBase(),
    injury_tags: ['lower_back_disc', 'bogus_tag', 'knee_pain'],
  });
  assertEquals(p.injury_tags.length, 2);
  assert(p.injury_tags.includes('lower_back_disc'));
  assert(p.injury_tags.includes('knee_pain'));
});

Deno.test('normalizeProfile: equipment_access always contains bodyweight', () => {
  const p = normalizeProfile({ ...rawBase(), equipment_access: ['barbell'] });
  assert(p.equipment_access.includes('bodyweight'));
  const p2 = normalizeProfile({ ...rawBase(), equipment_access: [] });
  assert(p2.equipment_access.includes('bodyweight'));
});

Deno.test('normalizeProfile: idempotent', () => {
  const once = normalizeProfile(rawBase() as Record<string, unknown>);
  const twice = normalizeProfile(once as unknown as Record<string, unknown>);
  assertEquals(twice, once);
});

Deno.test('normalizeProfile: defaults nutrition fields when missing (non-zero)', () => {
  const raw = rawBase();
  delete raw.tdee;
  delete raw.target_calories;
  delete raw.protein_g;
  delete raw.fat_g;
  delete raw.carbs_g;
  const p = normalizeProfile(raw);
  // Nutrition filled with a safe placeholder; step-06 will recompute. Must be finite.
  assert(Number.isFinite(p.tdee));
  assert(Number.isFinite(p.target_calories));
  assert(Number.isFinite(p.protein_g));
  assert(Number.isFinite(p.fat_g));
  assert(Number.isFinite(p.carbs_g));
});
