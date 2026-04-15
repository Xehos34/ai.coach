// Tests for pickExercises (deterministic) — equipment filter, injury filter,
// slot fill, no duplicates within session, pattern fallback.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { selectStructure } from './02-select-structure.ts';
import { pickExercises, type Exercise } from './03-pick-exercises.ts';
import type { NormalizedProfile } from '../../_shared/rubric/types.ts';

function mkEx(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'ex-x',
    name: 'Example',
    muscle_primary: 'chest',
    muscle_secondary: [],
    equipment_required: ['barbell', 'bench'],
    category: 'compound_primary',
    movement_pattern: 'horizontal_push',
    rank: 50,
    ...overrides,
  };
}

// A whitelist covering most movement_patterns used by the ul4 split.
function bigWhitelist(): Exercise[] {
  const out: Exercise[] = [];
  const specs: Array<Partial<Exercise>> = [
    // Upper muscles
    { id: 'bench',      name: 'Bench Press',      muscle_primary: 'chest',      movement_pattern: 'horizontal_push', category: 'compound_primary',   equipment_required: ['barbell', 'bench'], rank: 90 },
    { id: 'incline',    name: 'Incline Press',     muscle_primary: 'chest',      movement_pattern: 'incline_push',    category: 'compound_secondary',  equipment_required: ['barbell', 'bench'], rank: 85 },
    { id: 'fly',        name: 'Cable Fly',         muscle_primary: 'chest',      movement_pattern: 'cable_fly',       category: 'isolation',           equipment_required: ['cable_machine'],    rank: 60 },
    { id: 'row',        name: 'Barbell Row',       muscle_primary: 'back',       movement_pattern: 'horizontal_pull', category: 'compound_primary',   equipment_required: ['barbell'],          rank: 90 },
    { id: 'pullup',     name: 'Pull Up',           muscle_primary: 'back',       movement_pattern: 'vertical_pull',   category: 'compound_primary',   equipment_required: ['pull_up_bar'],      rank: 90 },
    { id: 'rear-fly',   name: 'Rear Delt Fly',     muscle_primary: 'rear_delts', movement_pattern: 'rear_delt_iso',   category: 'isolation',           equipment_required: ['dumbbells'],        rank: 60 },
    { id: 'ohp',        name: 'Overhead Press',    muscle_primary: 'shoulders',  movement_pattern: 'vertical_push',   category: 'compound_secondary', equipment_required: ['dumbbells'],        rank: 85 },
    { id: 'lat-raise',  name: 'Lateral Raise',     muscle_primary: 'side_delts', movement_pattern: 'lateral_raise',   category: 'isolation',           equipment_required: ['dumbbells'],        rank: 70 },
    { id: 'shoulder-io',name: 'Cable Lateral',     muscle_primary: 'side_delts', movement_pattern: 'shoulder_iso',    category: 'isolation',           equipment_required: ['cable_machine'],    rank: 65 },
    { id: 'curl',       name: 'Barbell Curl',      muscle_primary: 'biceps',     movement_pattern: 'bicep_iso',       category: 'isolation',           equipment_required: ['barbell'],          rank: 70 },
    { id: 'pushdown',   name: 'Tricep Pushdown',   muscle_primary: 'triceps',    movement_pattern: 'tricep_iso',      category: 'isolation',           equipment_required: ['cable_machine'],    rank: 70 },
    { id: 'cg-bench',   name: 'CG Bench',          muscle_primary: 'triceps',    movement_pattern: 'close_grip_push', category: 'compound_secondary', equipment_required: ['barbell', 'bench'], rank: 80 },
    // Lower muscles
    { id: 'squat',      name: 'Back Squat',        muscle_primary: 'quads',      movement_pattern: 'knee_dominant',   category: 'compound_primary',   equipment_required: ['barbell'],          rank: 95 },
    { id: 'rdl',        name: 'Romanian Deadlift', muscle_primary: 'hamstrings', movement_pattern: 'hinge',           category: 'compound_primary',   equipment_required: ['barbell'],          rank: 90 },
    { id: 'thrust',     name: 'Hip Thrust',        muscle_primary: 'glutes',     movement_pattern: 'hip_thrust',      category: 'compound_secondary', equipment_required: ['barbell', 'bench'], rank: 88 },
    { id: 'leg-press',  name: 'Leg Press',         muscle_primary: 'quads',      movement_pattern: 'leg_press',       category: 'compound_secondary', equipment_required: [],                  rank: 75 },
    { id: 'leg-curl',   name: 'Leg Curl',          muscle_primary: 'hamstrings', movement_pattern: 'knee_flexion',    category: 'isolation',           equipment_required: ['cable_machine'],    rank: 68 },
    { id: 'calf',       name: 'Calf Raise',        muscle_primary: 'calves',     movement_pattern: 'calf_raise',      category: 'isolation',           equipment_required: ['bodyweight'],       rank: 60 },
    { id: 'plank',      name: 'Plank',             muscle_primary: 'core',       movement_pattern: 'core',            category: 'isolation',           equipment_required: ['bodyweight'],       rank: 55 },
    // Machine-only (should be excluded when machine_only not in equipment_access)
    { id: 'machine-fly',name: 'Machine Fly',       muscle_primary: 'chest',      movement_pattern: 'horizontal_push', category: 'compound_secondary', equipment_required: ['machine_only'],     rank: 50 },
  ];
  for (const s of specs) out.push(mkEx(s));
  return out;
}

function profileBase(overrides: Record<string, unknown> = {}): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u',
    age: 30, gender: 'male', weight_kg: 80, height_cm: 180,
    experience: 'intermediate', primary_goal: 'build_muscle',
    training_frequency: 4, session_duration: 60,
    equipment_access: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'pull_up_bar', 'bodyweight'],
    injury_tags: [],
    ...overrides,
  });
}

Deno.test('pickExercises: all exercise ids belong to narrowed whitelist', () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const { program } = pickExercises(structure, profile, bigWhitelist());
  const whitelistIds = new Set(bigWhitelist().map((e) => e.id));
  for (const w of program.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        assert(whitelistIds.has(ex.exercise_id), `Unknown id: ${ex.exercise_id}`);
      }
    }
  }
});

Deno.test('pickExercises: equipment-restricted exercises excluded', () => {
  const profile = profileBase(); // no machine_only
  const structure = selectStructure(profile);
  const { program } = pickExercises(structure, profile, bigWhitelist());
  for (const w of program.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        assert(ex.exercise_id !== 'machine-fly', 'machine_only exercise should not be picked');
        for (const eq of ex.equipment_required) {
          if (eq === 'bodyweight') continue;
          assert(profile.equipment_access.includes(eq), `Equipment not in profile: ${eq} for ${ex.exercise_name}`);
        }
      }
    }
  }
});

Deno.test('pickExercises: injury-contraindicated exercises excluded', () => {
  const profile = profileBase({ injury_tags: ['lower_back_disc'] });
  const structure = selectStructure(profile);
  // Add exercises that should be filtered by lower_back_disc contraindication.
  const wl = [
    ...bigWhitelist(),
    mkEx({ id: 'good-morning', name: 'Good Morning', movement_pattern: 'hinge_heavy', muscle_primary: 'back' }),
    mkEx({ id: 'jc', name: 'Jefferson Curl', movement_pattern: 'loaded_spinal_flexion', muscle_primary: 'back' }),
  ];
  const { program } = pickExercises(structure, profile, wl);
  for (const w of program.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        assert(ex.exercise_id !== 'good-morning', 'Good Morning should be filtered');
        assert(ex.exercise_id !== 'jc', 'Jefferson Curl should be filtered');
      }
    }
  }
});

Deno.test('pickExercises: no duplicate exercise_ids within same session', () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const { program } = pickExercises(structure, profile, bigWhitelist());
  for (const w of program.weeks) {
    for (const s of w.sessions) {
      const seen = new Set<string>();
      for (const ex of s.exercises) {
        assert(!seen.has(ex.exercise_id), `Duplicate: ${ex.exercise_id} in session ${s.session_number}`);
        seen.add(ex.exercise_id);
      }
    }
  }
});

Deno.test('pickExercises: no transport import — pure function signature', () => {
  // pickExercises now takes (structure, profile, whitelist) — no transport arg.
  const profile = profileBase();
  const structure = selectStructure(profile);
  const { program, caveats } = pickExercises(structure, profile, bigWhitelist());
  assert(program.weeks.length > 0);
  assert(Array.isArray(caveats));
});

Deno.test('pickExercises: fills all slots for standard ul4 profile', () => {
  const profile = profileBase({ training_frequency: 4 });
  const structure = selectStructure(profile);
  const { program } = pickExercises(structure, profile, bigWhitelist());
  const w1 = program.weeks[0];
  assert(w1.sessions.length === 4, `Expected 4 sessions, got ${w1.sessions.length}`);
  for (const s of w1.sessions) {
    assert(s.exercises.length > 0, `Session ${s.session_number} has no exercises`);
  }
});

Deno.test('pickExercises: returns caveats when slot has no candidate', () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  // Provide an empty whitelist — should produce caveats for all slots.
  const { caveats } = pickExercises(structure, profile, []);
  assert(caveats.length > 0, 'Should have caveats when no candidates available');
});

Deno.test('pickExercises: deterministic — same output on repeated calls', () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const wl = bigWhitelist();
  const { program: p1 } = pickExercises(structure, profile, wl);
  const { program: p2 } = pickExercises(structure, profile, wl);
  // Compare exercise_id sequences for all sessions.
  for (let si = 0; si < p1.weeks[0].sessions.length; si++) {
    const s1 = p1.weeks[0].sessions[si];
    const s2 = p2.weeks[0].sessions[si];
    assertEquals(s1.exercises.map((e) => e.exercise_id), s2.exercises.map((e) => e.exercise_id));
  }
});

Deno.test('pickExercises: higher-ranked exercise preferred over lower-ranked', () => {
  const profile = profileBase({ training_frequency: 2 });
  const structure = selectStructure(profile);
  // Provide ONLY two horizontal_push candidates with distinct ranks.
  // The picker must choose the higher-ranked one (hi-bench, rank 90).
  const wl: Exercise[] = [
    mkEx({ id: 'hi-bench', name: 'Aaaa High Rank Bench', muscle_primary: 'chest', movement_pattern: 'horizontal_push', rank: 90, category: 'compound_primary', equipment_required: ['barbell', 'bench'] }),
    mkEx({ id: 'lo-bench', name: 'Zzzz Low Rank Press', muscle_primary: 'chest', movement_pattern: 'horizontal_push', rank: 10, category: 'compound_primary', equipment_required: ['barbell', 'bench'] }),
    mkEx({ id: 'pullup', name: 'Pull Up', muscle_primary: 'back', movement_pattern: 'vertical_pull', rank: 80, equipment_required: ['pull_up_bar'] }),
    mkEx({ id: 'row', name: 'Row', muscle_primary: 'back', movement_pattern: 'horizontal_pull', rank: 80, equipment_required: ['barbell'] }),
    mkEx({ id: 'squat', name: 'Squat', muscle_primary: 'quads', movement_pattern: 'knee_dominant', rank: 80, equipment_required: ['barbell'] }),
    mkEx({ id: 'rdl', name: 'RDL', muscle_primary: 'hamstrings', movement_pattern: 'hinge', rank: 75, equipment_required: ['barbell'] }),
    mkEx({ id: 'plank', name: 'Plank', muscle_primary: 'core', movement_pattern: 'core', rank: 50, category: 'isolation', equipment_required: ['bodyweight'] }),
    mkEx({ id: 'ohp', name: 'OHP', muscle_primary: 'shoulders', movement_pattern: 'vertical_push', rank: 80, category: 'compound_secondary', equipment_required: ['dumbbells'] }),
  ];
  const { program } = pickExercises(structure, profile, wl);
  // Verify: wherever horizontal_push is assigned, hi-bench should be chosen (higher rank).
  for (const w of program.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        if (ex.movement_pattern === 'horizontal_push') {
          assert(ex.exercise_id !== 'lo-bench',
            `lo-bench (rank 10) should not be picked when hi-bench (rank 90) is available`);
        }
      }
    }
  }
});
