import { format, addDays, startOfWeek } from 'date-fns';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useRescheduleSession } from '@/features/dashboard/rescheduleSession';
import { hapticFeedback } from '@telegram-apps/sdk-react';

interface RescheduleSheetProps {
  sessionId: string;
  currentDate: string; // ISO yyyy-MM-dd
  open: boolean;
  onClose: () => void;
}

export default function RescheduleSheet({ sessionId, currentDate, open, onClose }: RescheduleSheetProps) {
  const reschedule = useRescheduleSession();

  // Build the 6 other weekdays in the current week
  const weekMonday = startOfWeek(new Date(currentDate + 'T12:00:00'), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekMonday, i);
    return {
      date: d,
      iso: format(d, 'yyyy-MM-dd'),
      label: format(d, 'EEE'),
      dayOfMonth: format(d, 'd'),
    };
  }).filter((d) => d.iso !== currentDate);

  const handlePick = (newDate: string) => {
    reschedule.mutate(
      { sessionId, newDate },
      {
        onSuccess: () => {
          try {
            hapticFeedback.selectionChanged();
          } catch {
            // haptic not available outside Telegram
          }
          onClose();
        },
      },
    );
  };

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      {open && (
        <SheetContent side="bottom" className="pb-8">
          <SheetHeader>
            <SheetTitle className="text-t1">Move to...</SheetTitle>
          </SheetHeader>

          <div className="mt-4 space-y-2">
            {weekDays.map((d) => (
              <Button
                key={d.iso}
                data-testid={`move-to-${d.iso}`}
                variant="secondary"
                className="w-full justify-start gap-3 text-t1 bg-raised hover:bg-elevated border border-stroke"
                disabled={reschedule.isPending}
                onClick={() => handlePick(d.iso)}
              >
                <span className="font-medium w-10 text-left">{d.label}</span>
                <span className="text-t2" aria-hidden="true">·</span>
                <span className="font-display text-t1">{d.dayOfMonth}</span>
              </Button>
            ))}
          </div>

          {reschedule.isError && (
            <p className="mt-3 text-sm text-red" role="alert">
              {reschedule.error?.message ?? 'Failed to reschedule'}
            </p>
          )}
        </SheetContent>
      )}
    </Sheet>
  );
}
