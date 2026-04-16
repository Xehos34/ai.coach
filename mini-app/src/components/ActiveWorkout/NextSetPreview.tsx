interface Props {
  exerciseName: string;
  setNumber: number;
  targetReps: number;
  targetWeight: number;
  note?: string;
}

export function NextSetPreview({
  exerciseName,
  setNumber,
  targetReps,
  targetWeight,
  note,
}: Props) {
  return (
    <div className="w-full bg-raised border border-stroke rounded-xl p-3">
      <div className="text-[10px] text-t4 uppercase tracking-wider mb-1">
        Next set
      </div>
      <div className="text-sm font-semibold text-t1">
        {exerciseName} &mdash; Set {setNumber}
      </div>
      <div className="text-xs text-t3 mt-0.5">
        Target: {targetReps} reps @ {targetWeight} kg
        {note && (
          <>
            {' '}
            <span className="text-t4">&middot;</span>{' '}
            <span className="text-orange">{note}</span>
          </>
        )}
      </div>
    </div>
  );
}
