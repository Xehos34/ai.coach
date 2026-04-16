export type RestTier = 'compound_heavy' | 'compound_medium' | 'isolation';

const REST_SECONDS: Record<RestTier, number> = {
  compound_heavy: 180,
  compound_medium: 120,
  isolation: 75,
};

const COMPOUND_HEAVY_PATTERNS = new Set(['squat', 'hinge', 'push']);
const HEAVY_PRIMARY_MUSCLES = new Set([
  'chest',
  'quads',
  'glutes',
  'hamstrings',
  'back',
]);

export function getRestTier(exercise: {
  category?: string;
  movement_pattern?: string | null;
  muscle_group_primary: string;
  equipment_required?: string[] | null;
}): RestTier {
  if (exercise.category !== 'compound') return 'isolation';

  const hasBarbell =
    exercise.equipment_required?.some((e) =>
      e.toLowerCase().includes('barbell')
    ) ?? false;
  const isHeavyPattern = COMPOUND_HEAVY_PATTERNS.has(
    exercise.movement_pattern ?? ''
  );
  const isHeavyMuscle = HEAVY_PRIMARY_MUSCLES.has(
    exercise.muscle_group_primary.toLowerCase()
  );

  if (hasBarbell && isHeavyPattern && isHeavyMuscle) return 'compound_heavy';
  if (isHeavyMuscle) return 'compound_medium';
  return 'isolation';
}

export function getRestSeconds(
  exercise: Parameters<typeof getRestTier>[0]
): number {
  return REST_SECONDS[getRestTier(exercise)];
}
