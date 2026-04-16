interface Props {
  seconds: number;
  totalSeconds: number;
  isRunning: boolean;
}

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function CircularTimer({ seconds, totalSeconds }: Props) {
  const pct = totalSeconds > 0 ? seconds / totalSeconds : 0;
  const offset = CIRCUMFERENCE - pct * CIRCUMFERENCE;

  const color =
    seconds <= 10
      ? 'var(--red)'
      : seconds <= 30
        ? 'var(--orange)'
        : 'var(--teal)';

  const mm = Math.floor(seconds / 60);
  const ss = seconds % 60;

  return (
    <div className="relative w-[140px] h-[140px]">
      <svg
        width="140"
        height="140"
        className="-rotate-90"
      >
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke="var(--stroke)"
          strokeWidth="5"
        />
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{
            transition:
              'stroke-dashoffset 0.25s linear, stroke 0.4s',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold font-display text-t1 tracking-tighter">
          {mm}:{ss.toString().padStart(2, '0')}
        </span>
        <span className="text-[10px] text-t3 mt-0.5">rest</span>
      </div>
    </div>
  );
}
