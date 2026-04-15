// scripts/eval-all-profiles.ts
//
// Runs the deterministic generate-program pipeline against all 5 golden
// profiles and prints a smoke-gate pass/fail matrix. Exits non-zero if any
// row is not `ship`.
//
// Post-04-06: no LLM in the loop (step 7 narrator is stubbed with mockTransport).
//
// Usage:
//   deno run --allow-read --allow-env scripts/eval-all-profiles.ts

import { runPipeline } from '../supabase/functions/generate-program/orchestrator.ts';
import { mockTransport } from '../supabase/functions/_shared/llm/transport.ts';
import type { NormalizedProfile } from '../supabase/functions/_shared/rubric/types.ts';
import { goldenWhitelist } from './fixtures/whitelist.ts';

const PROFILE_FILES = [
  '01-beginner-general-health.json',
  '02-intermediate-hypertrophy.json',
  '03-advanced-strength.json',
  '04-injured-returning.json',
  '05-pablo-real.json',
];

async function readProfile(name: string): Promise<NormalizedProfile> {
  const raw = await Deno.readTextFile(new URL(`./fixtures/profiles/${name}`, import.meta.url));
  return JSON.parse(raw) as NormalizedProfile;
}

function pad(s: string, n: number): string {
  return s.length >= n ? s : s + ' '.repeat(n - s.length);
}

async function main(): Promise<void> {
  const whitelist = goldenWhitelist();
  const transport = mockTransport({
    MEDIUM: { summary: 'stub', coaching_notes_by_exercise_id: {} },
  });

  console.log('');
  console.log(pad('Profile', 36) + pad('Gates', 8) + pad('Blocks', 8) + pad('Flags', 8) + 'Decision');
  console.log('-'.repeat(68));

  let anyFailed = false;
  const t0 = performance.now();

  for (const file of PROFILE_FILES) {
    const profile = await readProfile(file);
    const result = await runPipeline(profile, { whitelist, transport });
    const { report, ship } = result;
    const gates = `${report.hard_gates_passed}/${report.hard_gates_total}`;
    const label = file.replace('.json', '');
    const color = ship === 'ship' ? '\x1b[32m' : '\x1b[31m';
    console.log(
      pad(label, 36) +
      pad(gates, 8) +
      pad(String(report.block_violations.length), 8) +
      pad(String(report.flag_violations.length), 8) +
      `${color}${ship}\x1b[0m`,
    );
    if (ship !== 'ship') {
      anyFailed = true;
      for (const v of report.block_violations.slice(0, 5)) {
        console.log(`    [${v.gate_id}] ${v.message}${v.locus ? ` @ ${v.locus}` : ''}`);
      }
    }
  }

  const elapsed = Math.round(performance.now() - t0);
  console.log(`\nTotal: ${elapsed}ms`);

  if (anyFailed) Deno.exit(1);
}

if (import.meta.main) {
  await main();
}
