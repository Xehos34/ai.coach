const RPE_VALUES = [6, 7, 8, 9, 10] as const;

interface Props {
  onSelect: (rpe: number) => void;
  disabled?: boolean;
}

export function RpeButtonRow({ onSelect, disabled }: Props) {
  return (
    <div className="grid grid-cols-5 gap-2">
      {RPE_VALUES.map((rpe) => (
        <button
          key={rpe}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(rpe)}
          className="min-h-14 rounded-lg bg-primary text-primary-foreground text-xl font-bold"
        >
          {rpe}
        </button>
      ))}
    </div>
  );
}
