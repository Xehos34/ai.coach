import { useState } from 'react';
import { RpeInput } from './RpeInput';

interface Props {
  index: number;
  weight: number;
  reps: number;
  isDone: boolean;
  isNext: boolean;
  rpe: number | null;
  onWeightChange: (n: number) => void;
  onRepsChange: (n: number) => void;
  onCheck: () => void;
  onRpeChange?: (rpe: number) => void;
}

export function SetInputRow({
  index,
  weight,
  reps,
  isDone,
  isNext,
  rpe,
  onWeightChange,
  onRepsChange,
  onCheck,
  onRpeChange,
}: Props) {
  const [showRpe, setShowRpe] = useState(false);

  const handleCheck = () => {
    onCheck();
    if (onRpeChange && !isDone) {
      setShowRpe(true);
    }
  };

  const handleRpeSelect = (value: number) => {
    onRpeChange?.(value);
    setShowRpe(false);
  };

  const inputClass = (done: boolean) =>
    [
      'w-full rounded-md py-[7px] text-center font-display text-sm font-semibold outline-none',
      '[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none',
      done
        ? 'bg-transparent border border-transparent text-t4 line-through'
        : 'bg-elevated border border-stroke text-t1',
    ].join(' ');

  return (
    <>
      <div
        className={`grid grid-cols-[24px_1fr_1fr_32px] gap-2 items-center py-1 transition-opacity ${
          isDone ? 'opacity-50' : 'opacity-100'
        } ${
          isNext
            ? 'border-l-2 border-l-teal pl-2'
            : 'border-l-2 border-l-transparent pl-2'
        }`}
      >
        {/* Set number */}
        <span className="text-[11px] text-t4 text-center font-medium">
          {index + 1}
        </span>

        {/* Weight input */}
        <input
          type="number"
          value={weight || ''}
          onChange={(e) => onWeightChange(Number(e.target.value))}
          disabled={isDone}
          className={inputClass(isDone)}
          placeholder="kg"
        />

        {/* Reps input */}
        <input
          type="number"
          value={reps || ''}
          onChange={(e) => onRepsChange(Number(e.target.value))}
          disabled={isDone}
          className={inputClass(isDone)}
          placeholder="reps"
        />

        {/* Check button */}
        <button
          type="button"
          onClick={handleCheck}
          disabled={isDone}
          className={`w-7 h-7 rounded-md grid place-items-center ${
            isDone
              ? 'border-[1.5px] border-teal bg-teal'
              : 'border-[1.5px] border-stroke bg-transparent'
          }`}
        >
          {isDone && (
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--bg)"
              strokeWidth="3"
              strokeLinecap="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
        </button>
      </div>

      {/* RPE input shown after checking a set */}
      {showRpe && onRpeChange && !rpe && (
        <div className="pl-8 pr-2 pb-1">
          <RpeInput value={rpe} onChange={handleRpeSelect} />
        </div>
      )}
    </>
  );
}
