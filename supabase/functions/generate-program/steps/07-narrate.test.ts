// Tests for narrate — populates summary + coaching notes; non-fatal on transport failure.

import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { narrate } from './07-narrate.ts';
import { mockTransport } from '../../_shared/llm/transport.ts';
import { makeProfile, makeProgram } from '../../_shared/rubric/fixtures.ts';

Deno.test('narrate: populates summary and coaching_notes_by_exercise_id from mocked LLM', async () => {
  const program = makeProgram();
  const profile = makeProfile({ injury_tags: ['lower_back_disc'] });
  const transport = mockTransport({
    MEDIUM: {
      summary: 'Six-week hypertrophy block with upper-lower split.',
      coaching_notes_by_exercise_id: {
        'bench': 'Tuck elbows ~45°; full ROM.',
        'squat': 'Brace before each rep.',
      },
    },
  });
  const { program: out } = await narrate(program, profile, transport);
  assertEquals(out.summary, 'Six-week hypertrophy block with upper-lower split.');
  assert(out.coaching_notes_by_exercise_id);
  assert(Array.isArray(out.coaching_notes_by_exercise_id!['bench']) || typeof out.coaching_notes_by_exercise_id!['bench'] === 'string');
});

Deno.test('narrate: transport called once with tier=MEDIUM, temperature=0', async () => {
  const transport = mockTransport({
    MEDIUM: { summary: 's', coaching_notes_by_exercise_id: {} },
  });
  await narrate(makeProgram(), makeProfile(), transport);
  assertEquals(transport.callCount(), 1);
  const call = transport.calls()[0];
  assertEquals(call.tier, 'MEDIUM');
  assertEquals(call.temperature, 0);
});

Deno.test('narrate: prompt includes weeks count, split type, and user injuries', async () => {
  let seenPrompt = '';
  const transport = mockTransport({
    onCall: (opts) => { seenPrompt = opts.prompt; },
    canned: { MEDIUM: { summary: 's', coaching_notes_by_exercise_id: {} } },
  });
  const program = makeProgram();
  const profile = makeProfile({ injury_tags: ['lower_back_disc', 'knee_pain'] });
  await narrate(program, profile, transport);
  assert(seenPrompt.includes(String(program.weeks.length)), 'prompt missing weeks count');
  assert(seenPrompt.includes(program.split_name), 'prompt missing split name');
  assert(seenPrompt.includes('lower_back_disc'), 'prompt missing injury');
  assert(seenPrompt.includes('knee_pain'), 'prompt missing injury');
});

Deno.test('narrate: transport throws → program unchanged, caveat pushed', async () => {
  const transport = mockTransport({
    MEDIUM: new Error('LLM timeout'),
  });
  const program = makeProgram();
  const { program: out, caveats } = await narrate(program, makeProfile(), transport);
  assertEquals(out.summary, program.summary);
  assertEquals(out.coaching_notes_by_exercise_id, program.coaching_notes_by_exercise_id);
  assert(caveats.length > 0);
  assert(caveats.some((c) => /narrate|timeout|LLM/i.test(c)));
});
