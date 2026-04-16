import { CHIP_LABELS, type ChipLabel } from '@/features/coach/promptTemplates';

interface Props {
  onChipPress: (chip: ChipLabel) => void;
  disabled?: boolean;
}

export function QuickActionChips({ onChipPress, disabled }: Props) {
  return (
    <div className={`mt-1 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="text-[10px] text-t4 mb-1.5">Suggestions</div>
      <div className="flex flex-wrap gap-1.5">
        {CHIP_LABELS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => onChipPress(chip)}
            className="bg-elevated border border-stroke rounded-full px-3 py-1.5 text-[11px] text-t2 active:opacity-70 transition-opacity"
          >
            {chip}
          </button>
        ))}
      </div>
    </div>
  );
}
