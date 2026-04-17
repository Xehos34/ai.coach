import { RpeInput } from './RpeInput';
import { effortFromRpe } from './effortScale';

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
  onUncheck?: () => void;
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
  onUncheck,
  onRpeChange,
}: Props) {
  const showRpePicker = isDone && rpe == null;
  const effort = effortFromRpe(rpe);

  const handleCheck = () => {
    if (isDone) {
      onUncheck?.();
    } else {
      onCheck();
    }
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
        className={`grid grid-cols-[24px_1fr_1fr_28px_32px] gap-2 items-center py-1 transition-opacity ${
          isDone ? 'opacity-50' : 'opacity-100'
        } ${
          isNext
            ? 'border-l-2 border-l-teal pl-2'
            : 'border-l-2 border-l-transparent pl-2'
        }`}
      >
        <span className="text-[11px] text-t4 text-center font-medium">
          {index + 1}
        </span>

        <input
          type="number"
          value={weight || ''}
          onChange={(e) => onWeightChange(Number(e.target.value))}
          className={inputClass(isDone)}
          placeholder="kg"
        />

        <input
          type="number"
          value={reps || ''}
          onChange={(e) => onRepsChange(Number(e.target.value))}
          className={inputClass(isDone)}
          placeholder="reps"
        />

        <span
          className="text-base leading-none text-center"
          aria-label={effort ? `${effort.label} — RPE ${effort.rpe}` : undefined}
          title={effort ? `${effort.label} — RPE ${effort.rpe}` : undefined}
        >
          {effort?.emoji ?? ''}
        </span>

        <button
          type="button"
          onClick={handleCheck}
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

      {showRpePicker && onRpeChange && (
        <div className="pl-8 pr-2 pb-1">
          <RpeInput value={rpe} onChange={onRpeChange} />
        </div>
      )}
    </>
  );
}
