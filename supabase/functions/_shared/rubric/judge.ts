// LLM-as-judge — 4 categorical checks over a generated program.
// Deliberately categorical (none/minor/major), not scalar — prevents score drift.
// Single LLM call, structured JSON output, transport-agnostic.

import type { GeneratedProgram, JudgedCheck, JudgeResult, NormalizedProfile } from './types.ts';

const JUDGE_SYSTEM = `You are a conservative strength-and-conditioning reviewer grading a generated workout program.
You do NOT grade exercise selection against personal preferences — only against the profile's stated goal, equipment, injuries, and training history.
Return ONLY valid JSON matching the schema. No prose outside the JSON.
Each "concern" must be "none", "minor", or "major" — never a number, never "moderate".
"major" = would actively harm the user (injury risk, goal-incompatible structure).
"minor" = suboptimal but safe.
"none" = acceptable or better.`;

function buildPrompt(program: GeneratedProgram, profile: NormalizedProfile, hardGateSummary: string): string {
  const profileSummary = {
    goal: profile.primary_goal,
    secondary_goals: profile.secondary_goals,
    experience: profile.experience,
    frequency: profile.training_frequency,
    session_duration_min: profile.session_duration,
    injuries: profile.injury_tags,
    equipment: profile.equipment_access,
    body: { age: profile.age, gender: profile.gender, weight_kg: profile.weight_kg, height_cm: profile.height_cm },
  };
  return `Profile:
${JSON.stringify(profileSummary, null, 2)}

Hard-gate results (already passed or we wouldn't be asking you):
${hardGateSummary}

Program to evaluate:
${JSON.stringify(program, null, 2)}

Return JSON with exactly these keys:
{
  "J1_exercise_selection":    { "concern": "none|minor|major", "rationale": "1-2 sentences" },
  "J2_progression_coherence": { "concern": "none|minor|major", "rationale": "1-2 sentences" },
  "J3_narrative_quality":     { "concern": "none|minor|major", "rationale": "1-2 sentences" },
  "J4_injury_acknowledgment": { "concern": "none|minor|major", "rationale": "1-2 sentences" },
  "overall_concerns": ["free-form string", "..."],
  "specific_edits": [
    { "step_to_rerun": 2|3|4|5|7, "reason": "what's wrong", "constraint": "what the rerun must enforce" }
  ]
}

Guidance per check:
- J1 exercise_selection: are the chosen exercises appropriate for goal + experience + equipment? Any exercise that doesn't serve the stated goal?
- J2 progression_coherence: does progression across weeks make sense? Flat / uniform / chaotic progressions are concerns.
- J3 narrative_quality: if program.summary or coaching_notes_by_exercise_id are present, are they specific and actionable? Generic filler is a minor concern. Absent narrative on a final-stage program is a major concern.
- J4 injury_acknowledgment: does the program acknowledge the user's injuries where appropriate (e.g. volume modulation, cue emphasis, substitutions)? If injuries absent, "none".

If J3 has no narrative yet (pre-Step-7), mark J3 "none" with rationale "not yet generated".
`;
}

export interface JudgeRunResult {
  result: JudgeResult;
  raw: string;
  costUsd?: number;
  latencyMs: number;
  model: string;
}

export type TransportLike = <T>(
  opts: { prompt: string; system?: string; tier: 'EASY' | 'MEDIUM' | 'HARD'; maxTokens?: number; temperature?: number },
  parse: (raw: string) => T,
) => Promise<{ parsed: T; raw: string; costUsd?: number; latencyMs: number; model: string }>;

export async function runJudge(
  program: GeneratedProgram,
  profile: NormalizedProfile,
  hardGateSummary: string,
  transport: TransportLike,
): Promise<JudgeRunResult> {
  const prompt = buildPrompt(program, profile, hardGateSummary);
  const res = await transport(
    { prompt, system: JUDGE_SYSTEM, tier: 'MEDIUM', maxTokens: 2000, temperature: 0 },
    (raw) => parseJudgeOutput(raw),
  );
  return {
    result: res.parsed,
    raw: res.raw,
    costUsd: res.costUsd,
    latencyMs: res.latencyMs,
    model: res.model,
  };
}

function parseJudgeOutput(raw: string): JudgeResult {
  // Strip to outermost {...}
  const first = raw.indexOf('{');
  const last = raw.lastIndexOf('}');
  if (first === -1 || last === -1) throw new Error(`No JSON in judge output: ${raw.slice(0, 200)}`);
  const json = JSON.parse(raw.slice(first, last + 1));

  const concernVal = (v: unknown): 'none' | 'minor' | 'major' => {
    if (v === 'none' || v === 'minor' || v === 'major') return v;
    throw new Error(`Invalid concern value: ${JSON.stringify(v)}`);
  };
  const check = (obj: unknown, key: string): JudgedCheck => {
    if (!obj || typeof obj !== 'object') throw new Error(`Missing ${key}`);
    const o = obj as { concern?: unknown; rationale?: unknown };
    return { concern: concernVal(o.concern), rationale: String(o.rationale ?? '') };
  };

  return {
    J1_exercise_selection: check(json.J1_exercise_selection, 'J1'),
    J2_progression_coherence: check(json.J2_progression_coherence, 'J2'),
    J3_narrative_quality: check(json.J3_narrative_quality, 'J3'),
    J4_injury_acknowledgment: check(json.J4_injury_acknowledgment, 'J4'),
    overall_concerns: Array.isArray(json.overall_concerns) ? json.overall_concerns.map(String) : [],
    specific_edits: Array.isArray(json.specific_edits)
      ? json.specific_edits.map((e: { step_to_rerun?: number; reason?: string; constraint?: string }) => ({
          step_to_rerun: (e.step_to_rerun ?? 5) as 2 | 3 | 4 | 5 | 7,
          reason: String(e.reason ?? ''),
          constraint: String(e.constraint ?? ''),
        }))
      : [],
  };
}

// Deterministic ship/regenerate/refuse decision from judge + hard-gate results.
// Hard gates are source of truth for BLOCK; judge only flags concerns.
export function shipDecision(
  hasBlockViolation: boolean,
  judge: JudgeResult | undefined,
): 'ship' | 'regenerate' | 'refuse_and_ask' {
  if (hasBlockViolation) return 'regenerate';
  if (!judge) return 'ship';
  const majors = [judge.J1_exercise_selection, judge.J2_progression_coherence, judge.J3_narrative_quality, judge.J4_injury_acknowledgment]
    .filter((c) => c.concern === 'major').length;
  if (majors >= 2) return 'refuse_and_ask';
  if (majors === 1) return 'regenerate';
  return 'ship';
}
