export interface EffortOption {
  rpe: number;
  emoji: string;
  label: string;
}

export const EFFORT_OPTIONS: readonly EffortOption[] = [
  { rpe: 6, emoji: '🙂', label: 'Light' },
  { rpe: 7, emoji: '😐', label: 'Moderate' },
  { rpe: 8, emoji: '😤', label: 'Hard' },
  { rpe: 9, emoji: '🥵', label: 'Very Hard' },
  { rpe: 10, emoji: '💀', label: 'Max' },
] as const;

export function effortFromRpe(rpe: number | null): EffortOption | null {
  if (rpe == null) return null;
  const rounded = Math.min(10, Math.max(6, Math.ceil(rpe)));
  return EFFORT_OPTIONS.find((o) => o.rpe === rounded) ?? null;
}
