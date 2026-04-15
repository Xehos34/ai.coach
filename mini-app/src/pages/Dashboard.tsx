import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useToday } from '@/features/dashboard/useToday';
import { useStreak } from '@/features/dashboard/useStreak';
import { startSession } from '@/features/dashboard/startSession';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

interface AuthUser {
  id: string;
  first_name?: string;
}

function DashboardSkeleton() {
  return (
    <div className="p-4 pt-8 space-y-6" aria-label="Loading dashboard">
      <Skeleton className="h-9 w-32" />
      <Card>
        <CardContent className="p-6 space-y-4">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-14 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}

function ErrorBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="p-4 pt-8 space-y-4">
      <p className="text-base text-destructive">Something went wrong loading your dashboard.</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}

function estimateMinutes(exerciseCount: number): number {
  return Math.round(exerciseCount * 11); // ~11 min/exercise with warmups + rest
}

export default function Dashboard() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser({
          id: data.user.id,
          first_name: data.user.user_metadata?.first_name,
        });
      }
    });
  }, []);

  const today = useToday(user?.id);
  const streak = useStreak(user?.id);

  if (today.isLoading || !user) return <DashboardSkeleton />;
  if (today.isError) return <ErrorBanner onRetry={() => today.refetch()} />;

  const state = today.data!;
  const greeting = user?.first_name ? `Hi ${user.first_name}` : 'Hi';

  return (
    <div className="p-4 pt-8 space-y-6">
      <h1 className="text-3xl font-bold">{greeting}</h1>

      {(state.state === 'scheduled' || state.state === 'in_progress') && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="text-xs uppercase tracking-wider text-muted-foreground">TODAY</div>
            <h2 className="text-xl font-bold">
              Day {state.session.day_number}: {state.session.day_name}
            </h2>
            <p className="text-base">{state.exerciseCount} exercises</p>
            <p className="text-base">~{estimateMinutes(state.exerciseCount)} min</p>
            <Button
              className="w-full min-h-14 text-base font-bold"
              onClick={async () => {
                await startSession(state.session.id);
                navigate(`/workout/${state.session.id}`);
              }}
            >
              {state.state === 'in_progress' ? 'RESUME ▶' : 'START ▶'}
            </Button>
          </CardContent>
        </Card>
      )}

      {(state.state === 'scheduled' || state.state === 'in_progress') && (
        <div className="text-xs text-muted-foreground space-y-1">
          <p>
            Week {state.program.current_week ?? 1}/{state.program.weeks_duration} · 🔥{' '}
            {streak.data ?? 0}
          </p>
        </div>
      )}

      {state.state === 'rest' && (
        <Card className="bg-muted">
          <CardContent className="p-6 space-y-2">
            <h2 className="text-xl font-bold">🛌 Rest day</h2>
            <p className="text-base">Next: tomorrow — {state.nextDay}</p>
            <a
              className="text-[color:var(--primary)] underline text-sm"
              href="#ad-hoc"
            >
              Log ad-hoc workout
            </a>
          </CardContent>
        </Card>
      )}

      {state.state === 'generating' && (
        <Card>
          <CardContent className="p-6 space-y-2">
            <h2 className="text-xl font-bold">Building your program…</h2>
            <p className="text-base">This usually takes about 30 seconds</p>
          </CardContent>
        </Card>
      )}

      {state.state === 'ready' && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="text-xl font-bold">Your program is ready</h2>
            <p className="text-base">
              {state.program.weeks_duration} weeks · {state.program.program_name}
            </p>
            <Button className="w-full min-h-12 text-base font-bold">Review program</Button>
          </CardContent>
        </Card>
      )}

      {state.state === 'no_program' && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="text-xl font-bold">Welcome 👋</h2>
            <p className="text-base">
              Let's build your personalized training program. Takes about 90 seconds.
            </p>
            <Button
              className="w-full min-h-14 text-base font-bold"
              onClick={() => navigate('/onboarding')}
            >
              Build my program ▶
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex gap-3">
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => navigate('/exercises')}
        >
          Exercises
        </Button>
        <Button
          variant="secondary"
          className="flex-1"
          onClick={() => navigate('/history')}
        >
          History
        </Button>
      </div>
    </div>
  );
}
