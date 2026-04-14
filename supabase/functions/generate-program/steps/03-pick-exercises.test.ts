// Tests for pickExercises — whitelist narrowing, forbidden-pattern filter, LLM-per-session,
// substitution fallback.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { normalizeProfile } from './01-normalize-profile.ts';
import { selectStructure } from './02-select-structure.ts';
import { pickExercises, type Exercise } from './03-pick-exercises.ts';
import { mockTransport } from '../../_shared/llm/transport.ts';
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

function bigWhitelist(): Exercise[] {
  const out: Exercise[] = [];
  const patterns = ['horizontal_push', 'vertical_push', 'horizontal_pull', 'vertical_pull',
                    'knee_dominant', 'hinge', 'hip_thrust', 'shoulder_iso', 'bicep_iso',
                    'tricep_iso', 'lateral_raise', 'rear_delt_iso', 'calf_raise', 'core',
                    'incline_push', 'cable_fly', 'leg_press'];
  const muscles = ['chest', 'back', 'quads', 'hamstrings', 'glutes', 'shoulders', 'biceps', 'triceps'] as const;
  const equipOptions = [['barbell', 'bench'], ['dumbbells'], ['cable_machine'], ['bodyweight'], ['machine_only']];
  for (let i = 0; i < 100; i++) {
    out.push(mkEx({
      id: `ex-${i}`,
      name: `Exercise ${i}`,
      muscle_primary: muscles[i % muscles.length],
      movement_pattern: patterns[i % patterns.length],
      equipment_required: equipOptions[i % equipOptions.length],
      category: (i % 3 === 0 ? 'compound_primary' : i % 3 === 1 ? 'compound_secondary' : 'isolation'),
      rank: 100 - i,
    }));
  }
  // Add one forbidden-pattern exercise so forbidden-filter test has something to remove.
  out.push(mkEx({
    id: 'bad-ohp',
    name: 'Barbell Behind the Neck Press',
    movement_pattern: 'overhead_press_barbell',
    equipment_required: ['barbell'],
  }));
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

function pickSlot(raw: string): { slots: Array<{ slot_index: number; exercise_id: string }> } {
  return JSON.parse(raw);
}

Deno.test('pickExercises: whitelist narrowed by user equipment before LLM', () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const whitelist = bigWhitelist();
  const seenPrompts: string[] = [];
  const transport = mockTransport({
    onCall: (opts) => { seenPrompts.push(opts.prompt); },
    canned: {
      EASY: (opts) => {
        // Extract first id from the prompt's candidates list and return it.
        const match = opts.prompt.match(/- ([\w-]+) \(/);
        const id = match ? match[1] : 'ex-0';
        // Need enough slots — infer count from "Slots to fill: N"
        const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
        return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: id })) };
      },
    },
  });

  return pickExercises(structure, profile, whitelist, transport).then(({ program }) => {
    // Every exercise produced must be in equipment-available subset.
    for (const w of program.weeks) {
      for (const s of w.sessions) {
        for (const ex of s.exercises) {
          for (const eq of ex.equipment_required) {
            if (eq === 'bodyweight') continue;
            assert(profile.equipment_access.includes(eq), `Unexpected equipment: ${eq} in ${ex.exercise_name}`);
          }
        }
      }
    }
    // Ensure prompt never included the machine_only candidate.
    for (const p of seenPrompts) {
      assert(!p.includes('machine_only'), 'Prompt leaked machine_only equipment');
    }
  });
});

Deno.test('pickExercises: injury contraindication pre-filtered before LLM', async () => {
  const profile = profileBase({ injury_tags: ['lower_back_disc'] });
  const structure = selectStructure(profile);
  const whitelist: Exercise[] = [
    mkEx({ id: 'bad-gm', name: 'Good Morning', movement_pattern: 'hinge_heavy', muscle_primary: 'back' }),
    mkEx({ id: 'bad-jc', name: 'Jefferson Curl', movement_pattern: 'loaded_spinal_flexion', muscle_primary: 'back' }),
    mkEx({ id: 'ok-row', name: 'Barbell Row', movement_pattern: 'horizontal_pull', muscle_primary: 'back', category: 'compound_primary', equipment_required: ['barbell'] }),
    mkEx({ id: 'ok-bench', name: 'Bench Press', movement_pattern: 'horizontal_push', muscle_primary: 'chest', equipment_required: ['barbell', 'bench'] }),
    mkEx({ id: 'ok-squat', name: 'Back Squat', movement_pattern: 'knee_dominant', muscle_primary: 'quads', equipment_required: ['barbell'] }),
    mkEx({ id: 'ok-curl', name: 'DB Curl', movement_pattern: 'bicep_iso', muscle_primary: 'biceps', category: 'isolation', equipment_required: ['dumbbells'] }),
  ];

  const promptsSeen: string[] = [];
  const transport = mockTransport({
    onCall: (opts) => { promptsSeen.push(opts.prompt); },
    canned: {
      EASY: (opts) => {
        const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
        return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: 'ok-row' })) };
      },
    },
  });

  const { program } = await pickExercises(structure, profile, whitelist, transport);
  for (const w of program.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    assert(ex.exercise_id !== 'bad-gm', 'Good Morning should be filtered');
    assert(ex.exercise_id !== 'bad-jc', 'Jefferson Curl should be filtered');
  }
  for (const p of promptsSeen) {
    assert(!p.includes('bad-gm'), 'Prompt leaked forbidden exercise');
    assert(!p.includes('bad-jc'), 'Prompt leaked forbidden exercise');
  }
});

Deno.test('pickExercises: LLM called once per session', async () => {
  const profile = profileBase({ training_frequency: 4 });
  const structure = selectStructure(profile);
  const whitelist = bigWhitelist();
  const transport = mockTransport({
    EASY: (opts) => {
      const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
      const idMatch = opts.prompt.match(/- ([\w-]+) \(/);
      const id = idMatch ? idMatch[1] : 'ex-0';
      return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: id })) };
    },
  });
  await pickExercises(structure, profile, whitelist, transport);
  assertEquals(transport.callCount(), 4);
});

Deno.test('pickExercises: substitution fallback when LLM returns bogus exercise_id', async () => {
  const profile = profileBase({ training_frequency: 2 });
  const structure = selectStructure(profile);
  const whitelist = bigWhitelist();
  const transport = mockTransport({
    EASY: (opts) => {
      const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
      // Return a bogus id for slot 0; valid for the rest.
      const firstIdMatch = opts.prompt.match(/- ([\w-]+) \(/);
      const validId = firstIdMatch ? firstIdMatch[1] : 'ex-0';
      return {
        slots: Array.from({ length: slotCount }, (_, i) => ({
          slot_index: i,
          exercise_id: i === 0 ? 'totally-fake-id-xyz' : validId,
        })),
      };
    },
  });
  const { program, caveats } = await pickExercises(structure, profile, whitelist, transport);
  const ids = new Set(whitelist.map((e) => e.id));
  for (const w of program.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    assert(ids.has(ex.exercise_id), `substituted id should be in whitelist: got ${ex.exercise_id}`);
  }
  assert(caveats.length > 0, 'caveats should mention substitution');
  assert(caveats.some((c) => /substitut/i.test(c)));
});

Deno.test('pickExercises: every returned exercise id belongs to narrowed whitelist', async () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const whitelist = bigWhitelist();
  const transport = mockTransport({
    EASY: (opts) => {
      const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
      const idMatch = opts.prompt.match(/- ([\w-]+) \(/);
      const id = idMatch ? idMatch[1] : 'ex-0';
      return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: id })) };
    },
  });
  const { program } = await pickExercises(structure, profile, whitelist, transport);
  const ids = new Set(whitelist.map((e) => e.id));
  for (const w of program.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    assert(ids.has(ex.exercise_id));
  }
});

Deno.test('pickExercises: prompt contains session emphasis and movement patterns', async () => {
  const profile = profileBase();
  const structure = selectStructure(profile);
  const whitelist = bigWhitelist();
  const seen: string[] = [];
  const transport = mockTransport({
    onCall: (opts) => { seen.push(opts.prompt); },
    canned: {
      EASY: (opts) => {
        const slotCount = Number(opts.prompt.match(/Slots to fill: (\d+)/)?.[1] ?? 1);
        const idMatch = opts.prompt.match(/- ([\w-]+) \(/);
        const id = idMatch ? idMatch[1] : 'ex-0';
        return { slots: Array.from({ length: slotCount }, (_, i) => ({ slot_index: i, exercise_id: id })) };
      },
    },
  });
  await pickExercises(structure, profile, whitelist, transport);
  assert(seen.length > 0);
  for (const [i, p] of seen.entries()) {
    const sess = structure.split[i];
    // Session emphasis muscles should appear in the prompt.
    for (const m of sess.muscle_emphasis) {
      assert(p.includes(m), `prompt ${i} missing emphasis ${m}`);
    }
    // At least one movement pattern should appear.
    assert(sess.movement_patterns.some((mp) => p.includes(mp)), `prompt ${i} missing movement pattern`);
  }
});
