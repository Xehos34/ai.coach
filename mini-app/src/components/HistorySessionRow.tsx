import { Card, CardContent } from '@/components/ui/card';
import { PRBadge } from './PRBadge';
import type { HistoryRow } from '@/features/history/useHistory';

interface Props {
  row: HistoryRow;
  isPR: boolean;
  onClick: () => void;
}

export function HistorySessionRow({ row, isPR, onClick }: Props) {
  const title = `Week ${row.week_number} · Day ${row.day_number}: ${row.day_name}`;
  const meta = `${row.total_sets} sets · ${row.duration_minutes ?? 0} min`;
  return (
    <Card onClick={onClick} className="cursor-pointer min-h-14">
      <CardContent className="p-3 flex items-center justify-between">
        <div>
          <div className="text-base font-bold">{title}</div>
          <div className="text-xs text-muted-foreground">{meta}</div>
        </div>
        {isPR && <PRBadge />}
      </CardContent>
    </Card>
  );
}
