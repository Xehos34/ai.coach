import { useNavigate } from 'react-router-dom';
import { useLaunchParams } from '@telegram-apps/sdk-react';
import { useHistory } from '@/features/history/useHistory';
import { usePRs } from '@/features/history/usePRs';
import { HistorySessionRow } from '@/components/HistorySessionRow';
import { Skeleton } from '@/components/ui/skeleton';

export default function WorkoutHistory() {
  const navigate = useNavigate();
  const launchParams = useLaunchParams();
  const userId = launchParams.initData?.user?.id?.toString() ?? '';
  const { data: rows = [], isLoading } = useHistory(userId);
  const { data: prSet = new Set<string>() } = usePRs(userId, rows.map((r) => r.id));

  return (
    <div className="p-4 pb-20">
      <h1 className="text-3xl font-bold mb-4">History</h1>
      {isLoading && (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      )}
      {!isLoading && rows.length === 0 && (
        <p className="text-base text-muted-foreground text-center py-8">
          No completed workouts yet
        </p>
      )}
      <div className="space-y-2">
        {rows.map((row) => (
          <HistorySessionRow
            key={row.id}
            row={row}
            isPR={prSet.has(row.id)}
            onClick={() => navigate(`/session/${row.id}`)}
          />
        ))}
      </div>
    </div>
  );
}
