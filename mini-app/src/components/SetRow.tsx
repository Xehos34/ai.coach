interface LoggedSet {
  id: string;
  set_number: number;
  weight_kg: number | null;
  reps: number | null;
  rpe: number | null;
  completed: boolean;
  skipped: boolean;
}

interface PlannedSet {
  setNumber: number;
  targetRepsMin: number | null;
  targetRepsMax: number | null;
  targetWeightKg: number | null;
}

type Props =
  | { type: 'logged'; set: LoggedSet }
  | { type: 'planned'; set: PlannedSet };

export function SetRow(props: Props) {
  if (props.type === 'logged') {
    const { set } = props;
    return (
      <div className="flex items-center gap-2 py-2 text-base">
        <span className="text-primary font-bold">✓</span>
        <span>
          {set.weight_kg}kg × {set.reps}
          {set.rpe != null ? ` @ RPE ${set.rpe}` : ''}
        </span>
      </div>
    );
  }

  const { set } = props;
  const repsLabel =
    set.targetRepsMin != null && set.targetRepsMax != null && set.targetRepsMin !== set.targetRepsMax
      ? `${set.targetRepsMin}–${set.targetRepsMax} reps`
      : `${set.targetRepsMin ?? set.targetRepsMax} reps`;

  return (
    <div className="flex items-center gap-2 py-2 text-base text-muted-foreground">
      <span>Set {set.setNumber}</span>
      <span>—</span>
      <span>{repsLabel}</span>
      {set.targetWeightKg != null && <span>@ {set.targetWeightKg}kg</span>}
    </div>
  );
}
