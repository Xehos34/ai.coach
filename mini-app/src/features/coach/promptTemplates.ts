export interface ExerciseContext {
  name: string;
  lastSetWeight: number | null;
  lastSetReps: number | null;
  lastSetRpe: number | null;
  setsCompleted: number;
  targetSets: number;
}

export const CHIP_LABELS = [
  'Adjust my weight',
  'Form check tip',
  'Am I recovered enough?',
  'Swap this exercise',
] as const;

export type ChipLabel = (typeof CHIP_LABELS)[number];

export function buildChipPrompt(chip: ChipLabel, ctx: ExerciseContext): string {
  switch (chip) {
    case 'Adjust my weight':
      return `I just did ${ctx.name} at ${ctx.lastSetWeight ?? '?'}kg x ${ctx.lastSetReps ?? '?'} RPE ${ctx.lastSetRpe ?? '?'}. Set ${ctx.setsCompleted}/${ctx.targetSets}. Should I adjust the weight for my next set?`;
    case 'Form check tip':
      return `Give me one key form cue for ${ctx.name} that I should focus on for my next set.`;
    case 'Am I recovered enough?':
      return `Based on my recent training, am I recovered enough for ${ctx.name}? I've done ${ctx.setsCompleted}/${ctx.targetSets} sets so far.`;
    case 'Swap this exercise':
      return `I can't do ${ctx.name} right now. Can you suggest a substitute that hits the same muscles with the equipment I have?`;
  }
}
