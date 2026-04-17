import { useState } from 'react';
import { Info } from 'lucide-react';
import { EFFORT_OPTIONS } from './effortScale';

interface Props {
  value: number | null;
  onChange: (rpe: number) => void;
}

export function RpeInput({ value, onChange }: Props) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1.5 relative">
        <span className="text-[11px] text-t3 font-medium">How did that feel?</span>
        <button
          type="button"
          onClick={() => setShowTooltip((v) => !v)}
          className="text-t4 hover:text-t2 transition-colors"
          aria-label="What is RPE?"
        >
          <Info size={13} />
        </button>

        {showTooltip && (
          <div className="absolute left-0 top-5 z-20 w-64 bg-elevated border border-stroke rounded-lg p-3 text-[11px] text-t2 leading-relaxed shadow-lg">
            <p className="font-semibold text-t1 mb-1">Rate of Perceived Exertion</p>
            <p>How hard the set felt. Maps to RPE 6–10.</p>
            <ul className="mt-1 space-y-0.5 text-t3">
              {EFFORT_OPTIONS.map((o) => (
                <li key={o.rpe}>
                  <span className="mr-1">{o.emoji}</span>
                  {o.label} — RPE {o.rpe}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="grid grid-cols-5 gap-1">
        {EFFORT_OPTIONS.map((o) => (
          <button
            key={o.rpe}
            type="button"
            onClick={() => onChange(o.rpe)}
            aria-label={`${o.label} — RPE ${o.rpe}`}
            className={`rounded-md py-1.5 text-lg leading-none border transition-colors ${
              value === o.rpe
                ? 'bg-teal-muted border-teal/30'
                : 'bg-elevated border-stroke'
            }`}
          >
            {o.emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
