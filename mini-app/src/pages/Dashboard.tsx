import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bed, Flame, Hand, Moon, Play, Sun } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToday } from '@/features/dashboard/useToday';
import { useStreak } from '@/features/dashboard/useStreak';
import { startSession } from '@/features/dashboard/startSession';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import WeekCalendar from '@/components/WeekCalendar';

interface AuthUser {
  id: string;
  first_name?: string;
}

const ICON_PROPS = {
  'aria-hidden': true,
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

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

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  if (today.isLoading || !user) return <DashboardSkeleton />;
  if (today.isError) return <ErrorBanner onRetry={() => today.refetch()} />;

  const state = today.data!;
  const greeting = user?.first_name ? `Hi ${user.first_name}` : 'Hi';

  return (
    <div className="p-4 pt-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-t1">{greeting}</h1>
        <button
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="w-9 h-9 rounded-[10px] bg-raised border border-stroke grid place-items-center"
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-t3" {...ICON_PROPS} />
          ) : (
            <Moon className="h-4 w-4 text-t3" {...ICON_PROPS} />
          )}
        </button>
      </div>

      {(state.state === 'scheduled' || state.state === 'in_progress') && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="text-xs uppercase tracking-wider text-t2">TODAY</div>
            <h2 className="text-xl font-bold text-t1">
              Day <span className="font-display">{state.session.day_number}</span>: {state.session.day_name}
            </h2>
            <p className="text-base text-t2">
              <span className="font-display text-t1">{state.exerciseCount}</span> exercises
            </p>
            <p className="text-base text-t2">
              ~<span className="font-display text-t1">{estimateMinutes(state.exerciseCount)}</span> min
            </p>
            <Button
              className="w-full min-h-14 text-base font-bold inline-flex items-center justify-center gap-2"
              onClick={async () => {
                await startSession(state.session.id);
                navigate(`/workout/${state.session.id}`);
              }}
            >
              {state.state === 'in_progress' ? 'RESUME' : 'START'}
              <Play className="h-5 w-5" {...ICON_PROPS} />
            </Button>
          </CardContent>
        </Card>
      )}

      {(state.state === 'scheduled' || state.state === 'in_progress') && (
        <div className="text-xs text-t2 space-y-1">
          <p className="inline-flex items-center gap-1.5">
            <span>
              Week <span className="font-display text-t1">{state.program.current_week ?? 1}</span>
              /<span className="font-display text-t1">{state.program.weeks_duration}</span>
            </span>
            <span aria-hidden="true">·</span>
            <Flame className="h-3.5 w-3.5 text-orange" {...ICON_PROPS} />
            <span className="font-display text-t1">{streak.data ?? 0}</span>
          </p>
        </div>
      )}

      {user && <WeekCalendar userId={user.id} />}

      {state.state === 'rest' && (
        <Card className="bg-elevated">
          <CardContent className="p-6 space-y-2">
            <h2 className="text-xl font-bold text-t1 inline-flex items-center gap-2">
              <Bed className="h-5 w-5 text-teal" {...ICON_PROPS} />
              Rest day
            </h2>
            <p className="text-base text-t2">Next: tomorrow — {state.nextDay}</p>
            <a
              className="text-teal underline text-sm"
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
            <h2 className="text-xl font-bold text-t1">Building your program…</h2>
            <p className="text-base text-t2">This usually takes about 30 seconds</p>
          </CardContent>
        </Card>
      )}

      {state.state === 'ready' && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="text-xl font-bold text-t1">Your program is ready</h2>
            <p className="text-base text-t2">
              <span className="font-display text-t1">{state.program.weeks_duration}</span> weeks · {state.program.program_name}
            </p>
            <Button className="w-full min-h-12 text-base font-bold">Review program</Button>
          </CardContent>
        </Card>
      )}

      {state.state === 'no_program' && (
        <Card>
          <CardContent className="p-6 space-y-3">
            <h2 className="text-xl font-bold text-t1 inline-flex items-center gap-2">
              Welcome
              <Hand className="h-5 w-5 text-teal" {...ICON_PROPS} />
            </h2>
            <p className="text-base text-t2">
              Let's build your personalized training program. Takes about 90 seconds.
            </p>
            <Button
              className="w-full min-h-14 text-base font-bold inline-flex items-center justify-center gap-2"
              onClick={() => navigate('/onboarding')}
            >
              Build my program
              <Play className="h-5 w-5" {...ICON_PROPS} />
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
