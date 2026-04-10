interface Props {
  value: number;
  onChange: (next: number) => void;
  disabled?: boolean;
}

export function WeightStepper({ value, onChange, disabled }: Props) {
  const step = (delta: number) =>
    onChange(Math.max(0, Math.round((value + delta) * 100) / 100));

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => step(-2.5)}
        disabled={disabled}
        className="min-h-14 min-w-14 rounded-lg bg-secondary text-secondary-foreground text-xl font-bold"
      >
        −2.5
      </button>
      <button
        type="button"
        onClick={() => step(-0.5)}
        disabled={disabled}
        className="min-h-14 min-w-14 rounded-lg bg-secondary text-secondary-foreground text-xl"
      >
        −
      </button>
      <div
        className="flex-1 text-center text-3xl font-bold tabular-nums"
        aria-label="weight-kg"
      >
        {value.toFixed(1)}
      </div>
      <button
        type="button"
        onClick={() => step(0.5)}
        disabled={disabled}
        className="min-h-14 min-w-14 rounded-lg bg-secondary text-secondary-foreground text-xl"
      >
        +
      </button>
      <button
        type="button"
        onClick={() => step(2.5)}
        disabled={disabled}
        className="min-h-14 min-w-14 rounded-lg bg-secondary text-secondary-foreground text-xl font-bold"
      >
        +2.5
      </button>
    </div>
  );
}
