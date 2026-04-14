// Step 7: narrate program with LLM.
// Populates program.summary + program.coaching_notes_by_exercise_id.
// Transport failures are non-fatal: original program is returned with a caveat.

import type {
  GeneratedProgram, NormalizedProfile,
} from '../../_shared/rubric/types.ts';
import type { Transport } from '../../_shared/llm/transport.ts';
import { extractJson } from '../../_shared/llm/transport.ts';

interface NarrateResponse {
  summary: string;
  coaching_notes_by_exercise_id: Record<string, string | string[]>;
}

function buildPrompt(program: GeneratedProgram, profile: NormalizedProfile): string {
  // Gather unique exercise IDs + names.
  const idToName = new Map<string, string>();
  for (const w of program.weeks) for (const s of w.sessions) for (const ex of s.exercises) {
    if (!idToName.has(ex.exercise_id)) idToName.set(ex.exercise_id, ex.exercise_name);
  }
  const lines = [...idToName.entries()].map(([id, name]) => `- ${id}: ${name}`).join('\n');

  const injuries = profile.injury_tags.length === 0 ? 'none' : profile.injury_tags.join(', ');

  return [
    `Write a concise coaching narrative for this training program.`,
    `Program: ${program.program_name}, split=${program.split_name}, ${program.weeks.length} weeks, ${program.periodization_model} periodization.`,
    `User: ${profile.experience} lifter, ${profile.age}yo, goal=${profile.primary_goal}.`,
    `Injuries / limitations: ${injuries}.`,
    `Training frequency: ${profile.training_frequency}/wk, ${profile.session_duration}min per session.`,
    ``,
    `Exercises in program:`,
    lines,
    ``,
    `Return JSON: {"summary": string (2-4 sentences), "coaching_notes_by_exercise_id": {exercise_id: string_or_array_of_cues}}`,
    `Coaching notes: one tip per exercise focused on form / safety / execution given the user's injuries.`,
  ].join('\n');
}

export async function narrate(
  program: GeneratedProgram,
  profile: NormalizedProfile,
  transport: Transport,
): Promise<{ program: GeneratedProgram; caveats: string[] }> {
  const caveats: string[] = [];
  try {
    const result = await transport<NarrateResponse>(
      {
        prompt: buildPrompt(program, profile),
        tier: 'MEDIUM',
        temperature: 0,
        maxTokens: 2500,
      },
      (raw) => extractJson<NarrateResponse>(raw),
    );
    const { summary, coaching_notes_by_exercise_id } = result.parsed;
    // Normalize notes to string[] per gate contract.
    const notes: Record<string, string[]> = {};
    for (const [id, val] of Object.entries(coaching_notes_by_exercise_id ?? {})) {
      notes[id] = Array.isArray(val) ? val.filter((x) => typeof x === 'string') : [String(val)];
    }
    return {
      program: {
        ...program,
        summary,
        coaching_notes_by_exercise_id: notes,
      },
      caveats,
    };
  } catch (err) {
    caveats.push(`narrate: LLM call failed (${(err as Error).message}); returning program without narrative`);
    return { program, caveats };
  }
}
