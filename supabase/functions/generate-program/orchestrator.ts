// Orchestrator: sequences steps 1→7 with a gate check + repair loop after step 6.
// - Judge is NOT run here (eval harness territory).
// - Max 2 repair iterations; persistent BLOCKs → regenerate, NO step-7 narrate.

import type {
  GeneratedProgram, NormalizedProfile, EvalReport, Violation,
} from '../_shared/rubric/types.ts';
import { runAllGates } from '../_shared/rubric/gates.ts';
import { shipDecision } from '../_shared/rubric/judge.ts';
import type { Transport } from '../_shared/llm/transport.ts';

import { normalizeProfile } from './steps/01-normalize-profile.ts';
import { selectStructure } from './steps/02-select-structure.ts';
import { pickExercises, type Exercise } from './steps/03-pick-exercises.ts';
import { planVolume } from './steps/04-plan-volume.ts';
import { prescribeLoad } from './steps/05-prescribe-load.ts';
import { computeNutrition } from './steps/06-compute-nutrition.ts';
import { narrate } from './steps/07-narrate.ts';
import { repair, type RepairContext } from './repair.ts';

export interface RunDeps {
  whitelist: Exercise[];
  transport: Transport;
}

export interface RunResult {
  program: GeneratedProgram;
  report: EvalReport;
  ship: 'ship' | 'regenerate' | 'refuse_and_ask';
}

const MAX_REPAIR_ITERS = 2;

function collectViolations(
  program: GeneratedProgram,
  profile: NormalizedProfile,
  whitelist: Set<string>,
): { blocks: Violation[]; flags: Violation[]; gatesPassed: number; gatesTotal: number } {
  const results = runAllGates(program, profile, whitelist);
  const blocks: Violation[] = [];
  const flags: Violation[] = [];
  let passed = 0;
  for (const r of results) {
    if (r.passed) passed++;
    for (const v of r.violations) {
      if (v.severity === 'BLOCK') blocks.push(v);
      else flags.push(v);
    }
  }
  return { blocks, flags, gatesPassed: passed, gatesTotal: results.length };
}

export async function runPipeline(
  rawProfile: NormalizedProfile,
  deps: RunDeps,
): Promise<RunResult> {
  const t0 = performance.now();

  // Step 1: defensive re-normalize.
  let profile = normalizeProfile(rawProfile as unknown as Record<string, unknown>);

  // Step 6 (pre): compute nutrition and fold into profile so G14 has valid inputs.
  const macros = computeNutrition(profile);
  profile = {
    ...profile,
    target_calories: macros.kcal,
    protein_g: macros.protein_g,
    fat_g: macros.fat_g,
    carbs_g: macros.carb_g,
  };

  // Step 2.
  const structure = selectStructure(profile);

  // Step 3.
  const caveats: string[] = [];
  const pick = await pickExercises(structure, profile, deps.whitelist, deps.transport);
  caveats.push(...pick.caveats);
  let program = pick.program;

  // Step 4.
  program = planVolume(program, structure, profile);

  // Step 5.
  program = prescribeLoad(program, profile);

  // Step 6 already folded into profile; ensure G14 has coherent tdee (matches computeNutrition baseline).
  // BMR * 1.55.
  const bmr = profile.gender === 'male'
    ? 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age + 5
    : 10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age - 161;
  profile = { ...profile, tdee: Math.round(bmr * 1.55) };

  // Gate check.
  const whitelistIds = new Set(deps.whitelist.map((e) => e.id));
  let v = collectViolations(program, profile, whitelistIds);

  // Repair loop (max 2 iters).
  const repairCtx: RepairContext = {
    structure,
    profile,
    whitelist: deps.whitelist,
    transport: deps.transport,
  };

  let iter = 0;
  while (v.blocks.length > 0 && iter < MAX_REPAIR_ITERS) {
    iter++;
    const { program: repaired, unrepaired } = await repair(program, v.blocks, repairCtx);
    program = repaired;
    profile = repairCtx.profile;
    v = collectViolations(program, profile, whitelistIds);
    if (unrepaired.length > 0 && v.blocks.length === unrepaired.length) {
      // Nothing changed — break early.
      break;
    }
  }

  const hasBlock = v.blocks.length > 0;
  const ship = shipDecision(hasBlock, undefined);

  // Step 7: narrate only on ship.
  if (ship === 'ship') {
    const narrated = await narrate(program, profile, deps.transport);
    program = narrated.program;
    caveats.push(...narrated.caveats);
  }

  const rubric_ms = Math.round(performance.now() - t0);
  const report: EvalReport = {
    program_name: program.program_name,
    hard_gates_passed: v.gatesPassed,
    hard_gates_total: v.gatesTotal,
    block_violations: v.blocks,
    flag_violations: v.flags,
    recommendation: ship,
    caveats,
    rubric_ms,
  };

  return { program, report, ship };
}
