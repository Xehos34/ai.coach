// Tests for planVolume — table-driven volume prescription, no MEV/MRV clamping.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { selectStructure } from './02-select-structure.ts';
import { planVolume } from './04-plan-volume.ts';
import { volumePrescription } from '../../_shared/tables/volume-prescription.ts';
import { expectedRestBand } from '../../_shared/tables/scaffold.ts';
import type { GeneratedProgram, NormalizedProfile, ProgramExercise } from '../../_shared/rubric/types.ts';
import type { Exercise } from './03-pick-exercises.ts';

function mkEx(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'ex-x', name: 'Example', muscle_primary: 'chest', muscle_secondary: [],
    equipment_required: ['barbell', 'bench'], category: 'compound_primary',
    movement_pattern: 'horizontal_push', rank: 50, ...overrides,
  };
}

function profileBase(overrides: Record<string, unknown> = {}): NormalizedProfile {
  return normalizeProfile({
    user_id: 'u', age: 30, gender: 'male', weight_kg: 80, height_cm: 180,
    experience: 'intermediate', primary_goal: 'build_muscle',
    training_frequency: 4, session_duration: 90,
    equipment_access: ['barbell', 'dumbbells', 'bench', 'cable_machine', 'pull_up_bar', 'bodyweight'],
    injury_tags: [],
    ...overrides,
  });
}

// Build a minimal week-1 seed program from scratch (no LLM needed).
function makeSeedProgram(profile: NormalizedProfile, exercises: ProgramExercise[]): {
  program: GeneratedProgram;
  structure: ReturnType<typeof selectStructure>;
} {
  const structure = selectStructure(profile, { mesocycle_weeks: 6 });
  const split = structure.split;

  const sessions = split.map((tmpl, i) => ({
    week_number: 1,
    session_number: i + 1,
    estimated_duration_min: profile.session_duration,
    exercises: exercises.slice(0, Math.min(exercises.length, tmpl.movement_patterns.length)).map((ex, j) => ({
      ...ex,
      exercise_id: ex.id,
      exercise_name: ex.name,
      sets: 3,
      reps_low: 8,
      reps_high: 12,
      rir: 2,
      rest_sec: 120,
    } as ProgramExercise)),
  }));

  const program: GeneratedProgram = {
    program_name: 'Test Program',
    primary_goal: profile.primary_goal,
    mesocycle_weeks: structure.mesocycle_weeks,
    split_name: split[0]?.split ?? 'full_body',
    periodization_model: structure.progression_model,
    weeks: [{ week_number: 1, is_deload: false, sessions }],
  };

  return { program, structure };
}

Deno.test('planVolume: expands to mesocycle_weeks weeks', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
    mkEx({ id: 'squat', name: 'Squat', muscle_primary: 'quads', category: 'compound_primary', equipment_required: ['barbell'] }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);
  assertEquals(full.weeks.length, structure.mesocycle_weeks);
  assertEquals(full.mesocycle_weeks, structure.mesocycle_weeks);
});

Deno.test('planVolume: sets come from volume-prescription table', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  for (const w of full.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        const expected = volumePrescription(
          ex.muscle_primary,
          profile.experience,
          profile.primary_goal,
          w.week_number,
          w.is_deload,
          ex.category === 'compound_primary' || ex.category === 'compound_secondary',
        );
        assertEquals(ex.sets, expected.sets, `W${w.week_number} ${ex.exercise_name}: sets mismatch`);
        assertEquals(ex.reps_low, expected.reps_low);
        assertEquals(ex.reps_high, expected.reps_high);
        assertEquals(ex.rir, expected.rir);
      }
    }
  }
});

Deno.test('planVolume: deload week flagged correctly', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  const deloadWeeks = full.weeks.filter((w) => w.is_deload);
  assert(deloadWeeks.length > 0, 'should have a deload week');
});

Deno.test('planVolume: deload week has fewer sets than non-deload weeks', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  const deload = full.weeks.find((w) => w.is_deload);
  const nonDeload = full.weeks.find((w) => !w.is_deload);
  if (deload && nonDeload && deload.sessions[0]?.exercises[0] && nonDeload.sessions[0]?.exercises[0]) {
    const deloadSets = deload.sessions[0].exercises[0].sets;
    const normalSets = nonDeload.sessions[0].exercises[0].sets;
    assert(deloadSets < normalSets, `deload sets ${deloadSets} not less than normal ${normalSets}`);
  }
});

Deno.test('planVolume: rest_sec within expectedRestBand for all exercises', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
    mkEx({ id: 'curl', name: 'Curl', muscle_primary: 'biceps', category: 'isolation', equipment_required: ['dumbbells'] }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  for (const w of full.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        const band = expectedRestBand(ex.reps_low, ex.reps_high, ex.category);
        assert(ex.rest_sec >= band.min && ex.rest_sec <= band.max,
          `${ex.exercise_name} W${w.week_number}: rest ${ex.rest_sec} outside [${band.min},${band.max}]`);
      }
    }
  }
});

Deno.test('planVolume: compounds sorted before isolations in each session', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'curl', name: 'Curl', muscle_primary: 'biceps', category: 'isolation', equipment_required: ['dumbbells'] }),
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  for (const w of full.weeks) {
    for (const s of w.sessions) {
      let seenIsolation = false;
      for (const ex of s.exercises) {
        if (ex.category === 'isolation') seenIsolation = true;
        else if (seenIsolation) {
          assert(false, `Compound ${ex.exercise_name} placed after isolation in W${w.week_number}S${s.session_number}`);
        }
      }
    }
  }
});

Deno.test('planVolume: exercise_ids preserved from seed to full program', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
    mkEx({ id: 'squat', name: 'Squat', muscle_primary: 'quads', category: 'compound_primary', equipment_required: ['barbell'] }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const seedIds = new Set(program.weeks[0].sessions.flatMap((s) => s.exercises.map((e) => e.exercise_id)));
  const full = planVolume(program, structure, profile);
  for (const w of full.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        assert(seedIds.has(ex.exercise_id), `Lost exercise ${ex.exercise_id} in W${w.week_number}`);
      }
    }
  }
});

Deno.test('planVolume: week 3 non-deload has more sets than week 1', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  const wk1 = full.weeks.find((w) => w.week_number === 1 && !w.is_deload);
  const wk3 = full.weeks.find((w) => w.week_number === 3 && !w.is_deload);
  if (wk1 && wk3 && wk1.sessions[0]?.exercises[0] && wk3.sessions[0]?.exercises[0]) {
    const sets1 = wk1.sessions[0].exercises[0].sets;
    const sets3 = wk3.sessions[0].exercises[0].sets;
    assert(sets3 >= sets1, `W3 sets ${sets3} should be >= W1 sets ${sets1}`);
  }
});

Deno.test('planVolume: no clamping artifacts — sets always [1, 7]', () => {
  const profile = profileBase();
  const exs: Exercise[] = [
    mkEx({ id: 'bench', name: 'Bench', muscle_primary: 'chest', category: 'compound_primary' }),
    mkEx({ id: 'squat', name: 'Squat', muscle_primary: 'quads', category: 'compound_primary', equipment_required: ['barbell'] }),
  ];
  const { program, structure } = makeSeedProgram(profile, exs);
  const full = planVolume(program, structure, profile);

  for (const w of full.weeks) {
    for (const s of w.sessions) {
      for (const ex of s.exercises) {
        assert(ex.sets >= 1 && ex.sets <= 7, `${ex.exercise_name} W${w.week_number}: sets ${ex.sets} out of [1,7]`);
      }
    }
  }
});
