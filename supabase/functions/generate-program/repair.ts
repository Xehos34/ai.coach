// Repair dispatcher. Groups violations by suggested_step and delegates to the
// matching step module. Does NOT run gates itself — orchestrator drives re-check.

import type {
  GeneratedProgram, NormalizedProfile, Violation,
} from '../_shared/rubric/types.ts';
import type { Transport } from '../_shared/llm/transport.ts';
import type { StructureDecision } from './steps/02-select-structure.ts';
import type { Exercise } from './steps/03-pick-exercises.ts';
import { selectStructure } from './steps/02-select-structure.ts';
import { pickExercises } from './steps/03-pick-exercises.ts';
import { planVolume } from './steps/04-plan-volume.ts';
import { prescribeLoad } from './steps/05-prescribe-load.ts';
import { computeNutrition } from './steps/06-compute-nutrition.ts';
import { narrate } from './steps/07-narrate.ts';

export interface RepairContext {
  structure: StructureDecision;
  profile: NormalizedProfile;
  whitelist: Exercise[];
  transport: Transport;
}

export async function repair(
  program: GeneratedProgram,
  violations: Violation[],
  ctx: RepairContext,
): Promise<{ program: GeneratedProgram; unrepaired: Violation[] }> {
  const unrepaired: Violation[] = [];
  let current = program;

  // Group by suggested_step to batch reruns.
  const groups = new Map<number, Violation[]>();
  for (const v of violations) {
    if (v.suggested_step === undefined) {
      unrepaired.push(v);
      continue;
    }
    const arr = groups.get(v.suggested_step) ?? [];
    arr.push(v);
    groups.set(v.suggested_step, arr);
  }

  // Process in step order so later reruns see earlier fixes.
  const stepOrder: number[] = [2, 3, 4, 5, 6, 7];
  for (const step of stepOrder) {
    const group = groups.get(step);
    if (!group || group.length === 0) continue;

    try {
      switch (step) {
        case 2: {
          // Re-select structure. Constraints encoded in profile already; for now just recompute.
          ctx.structure = selectStructure(ctx.profile);
          break;
        }
        case 3: {
          // Extract failing exercise_ids from loci to exclude from the whitelist this pass.
          const failingIds = new Set<string>();
          for (const v of group) {
            if (!v.locus) continue;
            // locus: /weeks/w/sessions/s/exercises/e
            const m = v.locus.match(/\/weeks\/(\d+)\/sessions\/(\d+)\/exercises\/(\d+)/);
            if (m) {
              const [_all, w, s, e] = m;
              const exList = current.weeks[+w]?.sessions[+s]?.exercises;
              const ex = exList?.[+e];
              if (ex) failingIds.add(ex.exercise_id);
            }
          }
          const narrowed = failingIds.size > 0
            ? ctx.whitelist.filter((x) => !failingIds.has(x.id))
            : ctx.whitelist;
          const { program: rePicked } = await pickExercises(ctx.structure, ctx.profile, narrowed, ctx.transport);
          // Preserve mesocycle structure from the existing program if it already has >1 weeks.
          current = current.weeks.length > 1
            ? planVolume(rePicked, ctx.structure, ctx.profile)
            : rePicked;
          break;
        }
        case 4: {
          current = planVolume(current, ctx.structure, ctx.profile);
          break;
        }
        case 5: {
          current = prescribeLoad(current, ctx.profile);
          break;
        }
        case 6: {
          const macros = computeNutrition(ctx.profile);
          ctx.profile = {
            ...ctx.profile,
            target_calories: macros.kcal,
            protein_g: macros.protein_g,
            fat_g: macros.fat_g,
            carbs_g: macros.carb_g,
          };
          break;
        }
        case 7: {
          const { program: narrated } = await narrate(current, ctx.profile, ctx.transport);
          current = narrated;
          break;
        }
        default:
          // Unknown step — surface as unrepaired.
          unrepaired.push(...group);
      }
    } catch (_err) {
      // If a step module blows up, surface violations unrepaired rather than crash the pipeline.
      unrepaired.push(...group);
    }
  }

  return { program: current, unrepaired };
}
