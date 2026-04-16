import { useState } from 'react';
import { Info } from 'lucide-react';

const RPE_VALUES = [6, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const;

interface Props {
  value: number | null;
  onChange: (rpe: number) => void;
}

export function RpeInput({ value, onChange }: Props) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      {/* Label + info icon */}
      <div className="flex items-center gap-1.5 relative">
        <span className="text-[11px] text-t3 font-medium">RPE</span>
        <button
          type="button"
          onClick={() => setShowTooltip((v) => !v)}
          className="text-t4 hover:text-t2 transition-colors"
          aria-label="What is RPE?"
        >
          <Info size={13} />
        </button>

        {/* Tooltip */}
        {showTooltip && (
          <div className="absolute left-0 top-5 z-20 w-64 bg-elevated border border-stroke rounded-lg p-3 text-[11px] text-t2 leading-relaxed shadow-lg">
            <p className="font-semibold text-t1 mb-1">
              Rate of Perceived Exertion
            </p>
            <p>
              How hard that set felt on a scale of 1&ndash;10.
            </p>
            <ul className="mt-1 space-y-0.5 text-t3">
              <li>7 = could do 3 more reps</li>
              <li>8 = could do 2 more</li>
              <li>9 = could do 1 more</li>
              <li>10 = maximum effort</li>
            </ul>
          </div>
        )}
      </div>

      {/* Segment control */}
      <div className="flex flex-wrap gap-1">
        {RPE_VALUES.map((rpe) => (
          <button
            key={rpe}
            type="button"
            onClick={() => onChange(rpe)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-colors ${
              value === rpe
                ? 'bg-teal-muted border-teal/30 text-teal'
                : 'bg-elevated border-stroke text-t2'
            }`}
          >
            {rpe}
          </button>
        ))}
      </div>
    </div>
  );
}
