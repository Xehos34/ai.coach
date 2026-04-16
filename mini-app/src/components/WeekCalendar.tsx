import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, isSameDay } from 'date-fns';
import { MoreHorizontal } from 'lucide-react';
import { useWeek, type WeekSession } from '@/features/dashboard/useWeek';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import RescheduleSheet from './RescheduleSheet';
import { cn } from '@/lib/utils';

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

interface WeekCalendarProps {
  userId: string;
}

function statePill(status: string | undefined): { label: string; className: string } {
  switch (status) {
    case 'scheduled':
      return { label: 'Scheduled', className: 'text-teal' };
    case 'in_progress':
      return { label: 'In progress', className: 'text-orange' };
    case 'completed':
      return { label: 'Completed', className: 'text-t2' };
    default:
      return { label: 'Rest', className: 'text-t3' };
  }
}

function cellStyle(session: WeekSession | null, isToday: boolean): string {
  const base = 'rounded-xl p-2 flex flex-col items-center gap-0.5 relative min-w-0 flex-1 cursor-pointer transition-colors';

  if (isToday) {
    return cn(base, 'bg-teal-muted border border-teal text-t1');
  }
  if (!session) {
    return cn(base, 'bg-raised text-t3');
  }
  if (session.status === 'completed') {
    return cn(base, 'bg-elevated text-t2');
  }
  if (session.status === 'in_progress') {
    return cn(base, 'bg-orange-muted border border-orange');
  }
  // scheduled
  return cn(base, 'bg-raised text-t1 border border-stroke');
}

export default function WeekCalendar({ userId }: WeekCalendarProps) {
  const week = useWeek(userId);
  const navigate = useNavigate();
  const [rescheduleTarget, setRescheduleTarget] = useState<{
    sessionId: string;
    currentDate: string;
  } | null>(null);
  const [restSheetOpen, setRestSheetOpen] = useState(false);

  if (week.isLoading || !week.data) {
    return (
      <div className="flex gap-1.5" aria-label="Loading week">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-20 flex-1 rounded-xl" />
        ))}
      </div>
    );
  }

  const today = new Date();
  const { days } = week.data;

  const handleCellClick = (session: WeekSession | null, iso: string) => {
    if (session) {
      navigate(`/session/${session.id}`);
    } else {
      setRestSheetOpen(true);
    }
  };

  const handleKebab = (e: React.MouseEvent, session: WeekSession, iso: string) => {
    e.stopPropagation();
    setRescheduleTarget({ sessionId: session.id, currentDate: iso });
  };

  return (
    <>
      <div className="flex gap-1.5">
        {days.map((day, i) => {
          const isToday = isSameDay(day.date, today);
          const { session } = day;
          const pill = statePill(session?.status);
          const showKebab = session && session.status !== 'completed';

          return (
            <div
              key={day.iso}
              data-testid={`day-cell-${day.iso}`}
              className={cellStyle(session, isToday)}
              onClick={() => handleCellClick(session, day.iso)}
              role="button"
              tabIndex={0}
              aria-label={`${WEEKDAY_LABELS[i]} ${format(day.date, 'd')} ${pill.label}`}
            >
              {showKebab && (
                <button
                  data-testid={`kebab-${session.id}`}
                  className="absolute top-1 right-1 w-5 h-5 grid place-items-center rounded-md hover:bg-stroke/40"
                  onClick={(e) => handleKebab(e, session, day.iso)}
                  aria-label={`Reschedule ${session.day_name}`}
                >
                  <MoreHorizontal className="w-3.5 h-3.5 text-t3" strokeWidth={1.8} />
                </button>
              )}

              <span className="text-[10px] font-medium uppercase tracking-wider text-t3">
                {WEEKDAY_LABELS[i]}
              </span>
              <span className={cn('text-sm font-display font-bold', isToday ? 'text-teal' : 'text-t1')}>
                {format(day.date, 'd')}
              </span>
              <span className={cn('text-[9px] font-medium', pill.className)}>
                {session ? session.day_name.slice(0, 6) : 'Rest'}
              </span>
            </div>
          );
        })}
      </div>

      {/* Rest day sheet */}
      <Sheet open={restSheetOpen} onOpenChange={setRestSheetOpen}>
        {restSheetOpen && (
          <SheetContent side="bottom" className="pb-8">
            <SheetHeader>
              <SheetTitle className="text-t1">Rest Day</SheetTitle>
            </SheetHeader>
            <p className="mt-3 text-sm text-t2">
              No workout scheduled. Enjoy your recovery!
            </p>
            <button
              className="mt-4 text-teal text-sm font-medium"
              onClick={() => setRestSheetOpen(false)}
            >
              Close
            </button>
          </SheetContent>
        )}
      </Sheet>

      {/* Reschedule sheet */}
      {rescheduleTarget && (
        <RescheduleSheet
          sessionId={rescheduleTarget.sessionId}
          currentDate={rescheduleTarget.currentDate}
          open={!!rescheduleTarget}
          onClose={() => setRescheduleTarget(null)}
        />
      )}
    </>
  );
}
