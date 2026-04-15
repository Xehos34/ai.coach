// scripts/eval-program.ts
//
// Run the full 14-gate rubric + optional LLM judge against a generated program.
// Usage:
//   deno run --allow-read --allow-env --allow-net \
//     scripts/eval-program.ts \
//     --profile <path.json> \
//     --program <path.json> \
//     [--llm claude-code|openrouter] \
//     [--skip-judge] \
//     [--whitelist <path.json>]   # optional set of valid exercise_ids
//
// Exit non-zero on any BLOCK violation.

import { runAllGates } from '../supabase/functions/_shared/rubric/gates.ts';
import { runJudge, shipDecision } from '../supabase/functions/_shared/rubric/judge.ts';
import type { EvalReport, GeneratedProgram, NormalizedProfile, Violation } from '../supabase/functions/_shared/rubric/types.ts';
import { makeTransport } from './lib/llm-transport.ts';

interface Args {
  profile: string;
  program: string;
  llm?: 'claude-code' | 'openrouter';
  skipJudge: boolean;
  whitelist?: string;
}

function parseArgs(): Args {
  const args = Deno.args;
  const get = (flag: string): string | undefined => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const has = (flag: string) => args.includes(flag);
  const profile = get('--profile');
  const program = get('--program');
  if (!profile || !program) {
    console.error('Usage: eval-program.ts --profile <path> --program <path> [--llm ...] [--skip-judge] [--whitelist <path>]');
    Deno.exit(2);
  }
  const llm = get('--llm') as 'claude-code' | 'openrouter' | undefined;
  return { profile, program, llm, skipJudge: has('--skip-judge'), whitelist: get('--whitelist') };
}

async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await Deno.readTextFile(path)) as T;
}

function tableLine(id: string, name: string, passed: boolean, n: number): string {
  const status = passed ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m';
  const count = passed ? '' : ` (${n} violation${n === 1 ? '' : 's'})`;
  return `  ${id}  ${status}  ${name}${count}`;
}

async function main() {
  const args = parseArgs();
  const profile = await readJson<NormalizedProfile>(args.profile);
  const program = await readJson<GeneratedProgram>(args.program);
  let whitelist: Set<string> | null = null;
  if (args.whitelist) {
    const list = await readJson<string[]>(args.whitelist);
    whitelist = new Set(list);
  }

  const rubricT0 = performance.now();
  const gateResults = runAllGates(program, profile, whitelist);
  const rubric_ms = Math.round(performance.now() - rubricT0);

  const block_violations: Violation[] = [];
  const flag_violations: Violation[] = [];
  for (const r of gateResults) {
    for (const v of r.violations) {
      (v.severity === 'BLOCK' ? block_violations : flag_violations).push(v);
    }
  }
  const hard_gates_total = gateResults.length;
  const hard_gates_passed = gateResults.filter((r) => r.passed).length;

  console.log(`\nProgram: ${program.program_name}`);
  console.log(`Profile: ${profile.user_id} — ${profile.primary_goal}, ${profile.training_frequency}×/wk, ${profile.session_duration}min\n`);
  console.log('Hard gates:');
  const gateNames: Record<string, string> = {
    G01: 'Exercise IDs exist',
    G02: 'Equipment available',
    G03: 'Weekly sets in MEV–MRV',
    G04: 'Sessions/wk match',
    G05: 'Freq ≥2×/wk (hypertrophy)',
    G06: 'Session duration ≤ budget',
    G07: 'No contraindicated exercises',
    G08: 'Rep ranges match goal',
    G09: 'Progression present',
    G10: 'Deload in weeks 4–6',
    G11: 'Compounds before isolation',
    G12: 'Rest matches rep×category',
    G13: 'Schema invariants',
    G14: 'Nutrition macros align',
  };
  for (const r of gateResults) {
    console.log(tableLine(r.gate_id, gateNames[r.gate_id] ?? r.gate_id, r.passed, r.violations.length));
  }
  console.log(`\nPassed: ${hard_gates_passed}/${hard_gates_total}   Rubric time: ${rubric_ms}ms`);

  if (block_violations.length > 0) {
    console.log(`\n\x1b[31mBLOCK violations (${block_violations.length}):\x1b[0m`);
    for (const v of block_violations.slice(0, 20)) {
      console.log(`  [${v.gate_id}] ${v.message}${v.locus ? ` @ ${v.locus}` : ''}`);
    }
    if (block_violations.length > 20) console.log(`  ... +${block_violations.length - 20} more`);
  }
  if (flag_violations.length > 0) {
    console.log(`\n\x1b[33mFLAG violations (${flag_violations.length}):\x1b[0m`);
    for (const v of flag_violations.slice(0, 10)) {
      console.log(`  [${v.gate_id}] ${v.message}${v.locus ? ` @ ${v.locus}` : ''}`);
    }
  }

  const report: EvalReport = {
    program_name: program.program_name,
    hard_gates_passed,
    hard_gates_total,
    block_violations,
    flag_violations,
    recommendation: 'ship',
    caveats: [],
    rubric_ms,
  };

  if (!args.skipJudge && block_violations.length === 0) {
    console.log('\nRunning LLM judge...');
    try {
      const transport = makeTransport(args.llm);
      const summary = gateResults
        .filter((r) => r.passed)
        .map((r) => r.gate_id).join(', ');
      const judgeT0 = performance.now();
      const { result, costUsd, latencyMs, model } = await runJudge(program, profile, summary, transport);
      const judge_ms = Math.round(performance.now() - judgeT0);
      report.judge = result;
      report.judge_ms = judge_ms;
      report.judge_cost_usd = costUsd;
      console.log(`  Model: ${model}    Latency: ${latencyMs}ms    Cost: $${costUsd?.toFixed(4) ?? 'n/a'}`);
      const line = (label: string, c: typeof result.J1_exercise_selection) => {
        const color = c.concern === 'major' ? '\x1b[31m' : c.concern === 'minor' ? '\x1b[33m' : '\x1b[32m';
        console.log(`  ${label}: ${color}${c.concern}\x1b[0m — ${c.rationale}`);
      };
      line('J1 exercise_selection   ', result.J1_exercise_selection);
      line('J2 progression_coherence', result.J2_progression_coherence);
      line('J3 narrative_quality    ', result.J3_narrative_quality);
      line('J4 injury_acknowledgment', result.J4_injury_acknowledgment);
      if (result.overall_concerns.length) {
        console.log('\n  Overall concerns:');
        for (const c of result.overall_concerns) console.log(`    - ${c}`);
      }
    } catch (e) {
      console.error(`\n  Judge failed: ${(e as Error).message}`);
      report.caveats.push(`judge_error: ${(e as Error).message}`);
    }
  }

  report.recommendation = shipDecision(block_violations.length > 0, report.judge);
  console.log(`\nRecommendation: \x1b[1m${report.recommendation}\x1b[0m`);

  if (block_violations.length > 0) Deno.exit(1);
}

if (import.meta.main) {
  await main();
}
