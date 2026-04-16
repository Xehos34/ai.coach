import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';

interface Props {
  open: boolean;
  setCount: number;
  elapsedMinutes: number;
  onCancel: () => void;
  onConfirm: () => void;
}

export function FinishWorkoutDialog({
  open,
  setCount,
  elapsedMinutes,
  onCancel,
  onConfirm,
}: Props) {
  return (
    <Dialog open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Finish workout?</DialogTitle>
          <DialogDescription>
            {setCount} sets logged · {elapsedMinutes} min
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-12 px-4 rounded-lg border border-border text-foreground text-base font-medium"
          >
            Keep going
          </button>
          <button
            type="button"
            onClick={onConfirm}
            data-testid="finish-dialog-confirm"
            className="min-h-12 px-4 rounded-lg bg-primary text-primary-foreground text-base font-bold"
          >
            Finish
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
