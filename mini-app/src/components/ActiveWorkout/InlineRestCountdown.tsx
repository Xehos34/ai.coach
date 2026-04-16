import { useEffect, useRef, useState } from 'react';

interface Props {
  /** Total rest duration in seconds (science-based: 180/120/75) */
  durationSec: number;
  /** Called when user taps "Skip rest" */
  onSkip: () => void;
  /** Called when the countdown reaches zero */
  onComplete: () => void;
}

/**
 * Inline rest countdown shown below the most-recently-checked set row.
 * Teal when >30s remain; orange when ≤30s; red when ≤10s.
 * Accessible: aria-live="polite" announces the remaining time.
 */
export function InlineRestCountdown({ durationSec, onSkip, onComplete }: Props) {
  const [remaining, setRemaining] = useState(durationSec);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  // Reset when durationSec changes (e.g. new set checked)
  useEffect(() => {
    setRemaining(durationSec);
  }, [durationSec]);

  useEffect(() => {
    if (remaining <= 0) {
      onCompleteRef.current();
      return;
    }

    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(id);
          return 0;
        }
        return r - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [remaining]);

  const pct = durationSec > 0 ? ((durationSec - remaining) / durationSec) * 100 : 100;

  const color =
    remaining <= 10
      ? 'bg-red-400'
      : remaining <= 30
        ? 'bg-orange-400'
        : 'bg-teal';

  const textColor =
    remaining <= 10
      ? 'text-red-500'
      : remaining <= 30
        ? 'text-orange-500'
        : 'text-teal';

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const label = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="mt-1 mb-2 pl-8 pr-2"
      role="timer"
      aria-label="Rest countdown"
      data-testid="inline-rest-countdown"
    >
      {/* Progress bar */}
      <div className="relative h-[3px] bg-stroke rounded-full overflow-hidden mb-1.5">
        <div
          className={`absolute left-0 top-0 h-full rounded-full transition-all duration-1000 ease-linear ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Time + skip */}
      <div className="flex items-center justify-between">
        <span
          className={`text-[11px] font-semibold font-display tabular-nums ${textColor}`}
          aria-live="polite"
          aria-atomic="true"
        >
          {label} rest
        </span>
        <button
          type="button"
          onClick={onSkip}
          className="text-[10px] text-t4 hover:text-t2 font-medium transition-colors"
        >
          Skip rest
        </button>
      </div>
    </div>
  );
}
