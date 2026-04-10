import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

interface Props {
  open: boolean;
  remainingSeconds: number;
  onSkip: () => void;
  onExtend: () => void;
}

export function RestTimerSheet({ open, remainingSeconds, onSkip, onExtend }: Props) {
  const mm = Math.floor(remainingSeconds / 60);
  const ss = remainingSeconds % 60;
  const display = `${mm}:${ss.toString().padStart(2, '0')}`;

  if (!open) return null;

  return (
    <Sheet open={open}>
      <SheetContent side="bottom" className="pb-safe">
        <SheetHeader>
          <SheetTitle className="text-2xl font-bold">Rest</SheetTitle>
          <SheetDescription className="text-3xl font-bold tabular-nums">
            {display} remaining
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onExtend}
            className="min-h-14 rounded-lg bg-secondary text-secondary-foreground text-lg font-bold"
          >
            +30s
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-14 rounded-lg bg-primary text-primary-foreground text-lg font-bold"
          >
            Skip rest
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
