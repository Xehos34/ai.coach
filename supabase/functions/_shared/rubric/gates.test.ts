// Tests for the 4 smoke-test gates: G01, G02, G07, G20.
// Run: cd supabase/functions && deno test _shared/rubric/gates.test.ts

import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { G02, G07, G20, makeG01, allGates, runAllGates } from './gates.ts';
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

Deno.test('G01 passes trivially when whitelist is null', () => {
  const r = makeG01(null).check(makeProgram(), makeProfile());
  assertEquals(r.passed, true);
});

// --- G02 ---

Deno.test('G02 passes when each session has a compound exercise', () => {
  // makeProgram creates sessions with compound exercises by default.
  assertEquals(G02.check(makeProgram(), makeProfile()).passed, true);
});

Deno.test('G02 fails when a session has only isolation exercises', () => {
  const p = clone(makeProgram());
  // Force all exercises in session 0 to isolation.
  for (const ex of p.weeks[0].sessions[0].exercises) {
    ex.category = 'isolation';
  }
  const r = G02.check(p, makeProfile());
  assertEquals(r.passed, false);
});

Deno.test('G02 passes empty session (no exercises = no violation)', () => {
  const p = clone(makeProgram());
  p.weeks[0].sessions[0].exercises = [];
  // Empty session doesn't fire G02 (nothing to check compound-ness on).
  const r = G02.check(p, makeProfile());
  assertEquals(r.passed, true);
});

// --- G07 ---

Deno.test('G07 passes with no injuries', () => {
  assertEquals(G07.check(makeProgram(), makeProfile()).passed, true);
});

Deno.test('G07 fails when user has lower_back_disc and Good Morning is in program', () => {
  const p = clone(makeProgram());
  p.weeks[0].sessions[0].exercises[0].exercise_name = 'Good Morning';
  p.weeks[0].sessions[0].exercises[0].movement_pattern = 'hinge_heavy';
  const r = G07.check(p, makeProfile({ injury_tags: ['lower_back_disc'] }));
  assertEquals(r.passed, false);
});

Deno.test('G07 passes with injuries when program avoids forbidden exercises', () => {
  // Profile has injury but the program only contains a bench press (safe for lower_back_disc).
  const p = clone(makeProgram());
  for (const w of p.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    ex.exercise_name = 'Bench Press';
    ex.movement_pattern = 'horizontal_push';
  }
  const r = G07.check(p, makeProfile({ injury_tags: ['lower_back_disc'] }));
  assertEquals(r.passed, true);
});

// --- G20 ---

Deno.test('G20 passes when all sets in [1, 7]', () => {
  assertEquals(G20.check(makeProgram(), makeProfile()).passed, true);
});

Deno.test('G20 fails when a non-deload exercise has 8 sets', () => {
  const p = clone(makeProgram());
  p.weeks[0].is_deload = false;
  p.weeks[0].sessions[0].exercises[0].sets = 8;
  const r = G20.check(p, makeProfile());
  assertEquals(r.passed, false);
});

Deno.test('G20 fails when a non-deload exercise has 0 sets', () => {
  const p = clone(makeProgram());
  p.weeks[0].is_deload = false;
  p.weeks[0].sessions[0].exercises[0].sets = 0;
  const r = G20.check(p, makeProfile());
  assertEquals(r.passed, false);
});

Deno.test('G20 passes deload week even if sets would normally be too low', () => {
  // Deload weeks are exempt from G20 (volume intentionally reduced).
  const p = clone(makeProgram());
  const deloadWeek = p.weeks.find((w) => w.is_deload);
  if (deloadWeek) {
    deloadWeek.sessions[0].exercises[0].sets = 1; // Low but allowed for deload
    const r = G20.check(p, makeProfile());
    assertEquals(r.passed, true);
  }
});

// --- registry ---

Deno.test('allGates returns exactly 4 gates', () => {
  const gates = allGates(null);
  assertEquals(gates.length, 4);
  const ids = gates.map((g) => g.id).sort();
  assertEquals(ids, ['G01', 'G02', 'G07', 'G20']);
});

Deno.test('runAllGates returns 4 results on valid program', () => {
  const results = runAllGates(makeProgram(), makeProfile(), null);
  assertEquals(results.length, 4);
});

Deno.test('runAllGates: all 4 pass on a well-formed program', () => {
  const p = makeProgram();
  const profile = makeProfile();
  const ids = new Set<string>();
  for (const w of p.weeks) for (const s of w.sessions) for (const e of s.exercises) ids.add(e.exercise_id);
  const results = runAllGates(p, profile, ids);
  for (const r of results) {
    assertEquals(r.passed, true, `Gate ${r.gate_id} should pass`);
  }
});
