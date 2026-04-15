// Deno tests for each of the 14 gates — one passing, one failing fixture.
// Run: cd supabase/functions && deno test _shared/rubric/gates.test.ts

import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  G02, G03, G04, G05, G06, G07, G08, G09, G10, G11, G12, G13, G14, makeG01,
} from './gates.ts';
import { makeProgram, makeProfile, clone } from './fixtures.ts';

// --- G01 ---
Deno.test('G01 passes when all ids in whitelist', () => {
  const p = makeProgram();
  const profile = makeProfile();
  const ids = new Set<string>();
  for (const w of p.weeks) for (const s of w.sessions) for (const e of s.exercises) ids.add(e.exercise_id);
  const r = makeG01(ids).check(p, profile);
  assertEquals(r.passed, true);
});
Deno.test('G01 fails on unknown id', () => {
  const p = makeProgram();
  const profile = makeProfile();
  const r = makeG01(new Set(['only-this-one'])).check(p, profile);
  assertEquals(r.passed, false);
});

// --- G02 ---
Deno.test('G02 passes when equipment available', () => {
  assertEquals(G02.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G02 fails when user has no barbell', () => {
  const profile = makeProfile({ equipment_access: ['dumbbells', 'bodyweight'] });
  const r = G02.check(makeProgram(), profile);
  assertEquals(r.passed, false);
});

// --- G03 ---
Deno.test('G03 passes within MEV–MRV', () => {
  assertEquals(G03.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G03 fails when chest way over MRV', () => {
  const p = clone(makeProgram());
  for (const w of p.weeks) if (!w.is_deload) for (const s of w.sessions) for (const e of s.exercises) {
    if (e.muscle_primary === 'chest') e.sets = 20;
  }
  assertEquals(G03.check(p, makeProfile()).passed, false);
});

// --- G04 ---
Deno.test('G04 passes when sessions/wk match', () => {
  assertEquals(G04.check(makeProgram(), makeProfile({ training_frequency: 4 })).passed, true);
});
Deno.test('G04 fails when sessions/wk mismatch', () => {
  assertEquals(G04.check(makeProgram(), makeProfile({ training_frequency: 3 })).passed, false);
});

// --- G05 ---
Deno.test('G05 passes for hypertrophy with ≥2×/wk per muscle', () => {
  assertEquals(G05.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G05 skipped for non-hypertrophy goal', () => {
  assertEquals(G05.check(makeProgram(), makeProfile({ primary_goal: 'build_strength' })).passed, true);
});

// --- G06 ---
Deno.test('G06 passes with 60min budget', () => {
  assertEquals(G06.check(makeProgram(), makeProfile({ session_duration: 60 })).passed, true);
});
Deno.test('G06 fails with 20min budget', () => {
  assertEquals(G06.check(makeProgram(), makeProfile({ session_duration: 20 })).passed, false);
});

// --- G07 ---
Deno.test('G07 passes with no injuries', () => {
  assertEquals(G07.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G07 fails when disc-bulge user has forbidden name', () => {
  const p = clone(makeProgram());
  p.weeks[0].sessions[0].exercises[0].exercise_name = 'Good Morning';
  const r = G07.check(p, makeProfile({ injury_tags: ['lower_back_disc'] }));
  assertEquals(r.passed, false);
});

// --- G08 ---
Deno.test('G08 passes when reps match hypertrophy', () => {
  assertEquals(G08.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G08 fails when most sets use 1–3 reps for hypertrophy', () => {
  const p = clone(makeProgram());
  for (const w of p.weeks) for (const s of w.sessions) for (const e of s.exercises) {
    e.reps_low = 1; e.reps_high = 3;
  }
  assertEquals(G08.check(p, makeProfile({ primary_goal: 'build_muscle' })).passed, false);
});

// --- G09 ---
Deno.test('G09 passes with progressive overload', () => {
  assertEquals(G09.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G09 fails with no progression', () => {
  const p = clone(makeProgram());
  // make every week identical (no deload either)
  for (const w of p.weeks) {
    w.is_deload = false;
    for (const s of w.sessions) for (const e of s.exercises) { e.reps_high = 10; e.reps_low = 6; e.sets = 3; e.rir = 2; }
  }
  assertEquals(G09.check(p, makeProfile()).passed, false);
});

// --- G10 ---
Deno.test('G10 passes with deload in week 5', () => {
  assertEquals(G10.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G10 flags missing deload', () => {
  const p = clone(makeProgram());
  for (const w of p.weeks) w.is_deload = false;
  assertEquals(G10.check(p, makeProfile()).passed, false);
});

// --- G11 ---
Deno.test('G11 passes when compounds precede isolation', () => {
  assertEquals(G11.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G11 flags compound after isolation', () => {
  const p = clone(makeProgram());
  // swap first two exercises so an isolation ends up before the compound
  const sess = p.weeks[0].sessions[0];
  sess.exercises[0].category = 'isolation';
  // second exercise remains compound_primary → violation
  assertEquals(G11.check(p, makeProfile()).passed, false);
});

// --- G12 ---
Deno.test('G12 passes with reasonable rest', () => {
  assertEquals(G12.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G12 flags 20s rest on compound', () => {
  const p = clone(makeProgram());
  p.weeks[0].sessions[0].exercises[0].rest_sec = 20;
  // G13 also fails this, but we only check G12 here
  assertEquals(G12.check(p, makeProfile()).passed, false);
});

// --- G13 ---
Deno.test('G13 passes on valid program', () => {
  assertEquals(G13.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G13 fails with sets=0', () => {
  const p = clone(makeProgram());
  p.weeks[0].sessions[0].exercises[0].sets = 0;
  assertEquals(G13.check(p, makeProfile()).passed, false);
});

// --- G14 ---
Deno.test('G14 passes on balanced macros', () => {
  assertEquals(G14.check(makeProgram(), makeProfile()).passed, true);
});
Deno.test('G14 fails when protein below floor', () => {
  const profile = makeProfile({ protein_g: 50 });  // 0.67 g/kg
  assertEquals(G14.check(makeProgram(), profile).passed, false);
});
Deno.test('G14 fails when build_muscle in deficit', () => {
  const profile = makeProfile({ primary_goal: 'build_muscle', target_calories: 2000, tdee: 2500 });
  assertEquals(G14.check(makeProgram(), profile).passed, false);
});
