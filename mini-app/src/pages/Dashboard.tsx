import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, Moon, Play, Settings, Sun } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useToday } from '@/features/dashboard/useToday';
import { useStreak } from '@/features/dashboard/useStreak';
import { useDashboardSummary } from '@/features/dashboard/useDashboardSummary';
import { useMuscleWork } from '@/features/dashboard/useMuscleWork';
import { usePersonalRecords } from '@/features/dashboard/usePersonalRecords';
import { useRecentWorkouts } from '@/features/dashboard/useRecentWorkouts';
import { startSession } from '@/features/dashboard/startSession';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import WeekCalendar from '@/components/WeekCalendar';
import StatStrip from '@/components/StatStrip';
import VolumeBars from '@/components/VolumeBars';
import MuscleWorkBars from '@/components/MuscleWorkBars';
import ConsistencyHeatmap from '@/components/ConsistencyHeatmap';
import PersonalRecordsList from '@/components/PersonalRecordsList';
import RecentWorkoutsList from '@/components/RecentWorkoutsList';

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

/* ---------- Section wrapper ---------- */
function Section({ label, right, children }: { label: string; right?: string; children: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex justify-between items-baseline mb-2.5 px-0.5">
        <span className="text-[11px] font-semibold text-t3 uppercase tracking-wider">{label}</span>
        {right && <span className="text-[11px] text-t4">{right}</span>}
      </div>
      {children}
    </div>
  );
}

/* ---------- Widget card ---------- */
function WidgetCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-raised rounded-xl border border-stroke px-3.5 py-3">
      {children}
    </div>
  );
}

/* ---------- Skeleton placeholder ---------- */
function DashboardSkeleton() {
  return (
    <div className="p-4 pt-3 space-y-4" aria-label="Loading dashboard">
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-12 w-full rounded-xl" />
      <Skeleton className="h-16 w-full" />
      <div className="flex justify-between">
        <Skeleton className="h-10 w-20" />
        <Skeleton className="h-10 w-20" />
        <Skeleton className="h-10 w-20" />
      </div>
      <Skeleton className="h-20 w-full rounded-xl" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}

/* ---------- Main Dashboard ---------- */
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
  const summary = useDashboardSummary(user?.id);
  const muscleWork = useMuscleWork(user?.id);
  const personalRecords = usePersonalRecords(user?.id);
  const recentWorkouts = useRecentWorkouts(user?.id);

  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains('dark'),
  );

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
  };

  if (today.isLoading || !user) return <DashboardSkeleton />;

  const state = today.data!;
  const streakWeeks = streak.data?.weeks ?? 0;
  const program = 'session' in (state as Record<string, unknown>)
    ? (state as { program: { current_week?: number; program_name?: string; weeks_duration?: number } }).program
    : 'program' in (state as Record<string, unknown>)
      ? (state as { program: { current_week?: number; program_name?: string; weeks_duration?: number } }).program
      : null;

  const weekLabel = program?.current_week ? `Week ${program.current_week}` : '';
  const splitLabel = program?.program_name
    ? program.program_name.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : '';
  const subtitle = [weekLabel, splitLabel].filter(Boolean).join(' \u00b7 ');
  const greeting = user?.first_name ? `${user.first_name}'s Training` : 'My Training';

  return (
    <div className="min-h-screen">
      {/* ---- Header ---- */}
      <header className="sticky top-0 z-10 bg-bg border-b border-stroke px-4 py-3">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold font-display tracking-tight text-t1">{greeting}</h1>
            {subtitle && <p className="text-xs text-t3 mt-0.5">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-3">
            {/* Streak */}
            <div className="text-right" data-testid="streak-display">
              <div className="text-lg font-bold font-display text-t1 inline-flex items-center gap-1">
                <Flame className="h-4 w-4 text-orange" {...ICON_PROPS} />
                {streak.isLoading ? '\u2014' : streakWeeks}
              </div>
              <div className="text-[9px] text-t3 tracking-wide uppercase">week streak</div>
            </div>
            {/* Theme toggle */}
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
        </div>
      </header>

      {/* ---- Content ---- */}
      <main className="px-3.5 pt-4 pb-24 space-y-5">
        {/* Start Workout button */}
        {state.state === 'scheduled' && (
          <Button
            className="w-full min-h-14 text-base font-bold rounded-xl inline-flex items-center justify-center gap-2"
            onClick={async () => {
              try {
                await startSession((state as { session: { id: string } }).session.id);
                navigate(`/workout/${(state as { session: { id: string } }).session.id}`);
              } catch (err) {
                console.error('Start session failed:', err);
              }
            }}
          >
            Start Workout
            <Play className="h-5 w-5" {...ICON_PROPS} />
          </Button>
        )}

        {state.state === 'in_progress' && (
          <Button
            className="w-full min-h-14 text-base font-bold rounded-xl inline-flex items-center justify-center gap-2"
            onClick={() => {
              navigate(`/workout/${(state as { session: { id: string } }).session.id}`);
            }}
          >
            Resume Workout
            <Play className="h-5 w-5" {...ICON_PROPS} />
          </Button>
        )}

        {state.state === 'no_program' && (
          <Button
            className="w-full min-h-14 text-base font-bold rounded-xl inline-flex items-center justify-center gap-2"
            onClick={() => navigate('/onboarding')}
          >
            Build my program
            <Play className="h-5 w-5" {...ICON_PROPS} />
          </Button>
        )}

        {state.state === 'generating' && (
          <WidgetCard>
            <h2 className="text-base font-bold text-t1">Building your program...</h2>
            <p className="text-sm text-t2 mt-1">This usually takes about 30 seconds</p>
          </WidgetCard>
        )}

        {state.state === 'ready' && (
          <WidgetCard>
            <h2 className="text-base font-bold text-t1">Your program is ready</h2>
            <Button className="w-full mt-3 min-h-12 text-base font-bold">Review program</Button>
          </WidgetCard>
        )}

        {/* Week Calendar */}
        <WeekCalendar userId={user.id} />

        {/* Stat Strip */}
        {summary.isLoading ? (
          <div className="flex justify-between px-1">
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-10 w-20" />
          </div>
        ) : summary.data ? (
          <StatStrip
            workouts={summary.data.statTiles.workoutsCount}
            volumeKg={summary.data.statTiles.totalVolumeKg}
            prs={summary.data.statTiles.newPrsCount}
          />
        ) : null}

        {/* Volume Bars */}
        <Section label="Volume">
          <WidgetCard>
            {summary.isLoading ? (
              <Skeleton className="h-[72px] w-full" />
            ) : summary.data ? (
              <VolumeBars bars={summary.data.volumeBars} />
            ) : (
              <p className="text-t3 text-sm">No volume data</p>
            )}
          </WidgetCard>
        </Section>

        {/* Muscle Work */}
        <Section label="Muscle work" right="7 days">
          <WidgetCard>
            {muscleWork.isLoading ? (
              <Skeleton className="h-[168px] w-full" />
            ) : (
              <MuscleWorkBars rows={muscleWork.data ?? []} />
            )}
          </WidgetCard>
        </Section>

        {/* Consistency Heatmap */}
        <Section label="Consistency">
          <WidgetCard>
            {summary.isLoading ? (
              <Skeleton className="h-[100px] w-full" />
            ) : summary.data ? (
              <ConsistencyHeatmap cells={summary.data.heatmap} />
            ) : (
              <p className="text-t3 text-sm">No consistency data</p>
            )}
          </WidgetCard>
        </Section>

        {/* Personal Records */}
        <Section label="Personal records">
          <WidgetCard>
            {personalRecords.isLoading ? (
              <Skeleton className="h-[120px] w-full" />
            ) : (
              <PersonalRecordsList records={personalRecords.data ?? []} />
            )}
          </WidgetCard>
        </Section>

        {/* Recent Workouts / History */}
        <Section label="History" right="See all">
          {recentWorkouts.isLoading ? (
            <Skeleton className="h-[160px] w-full rounded-xl" />
          ) : (
            <RecentWorkoutsList sessions={recentWorkouts.data ?? []} />
          )}
        </Section>
      </main>
    </div>
  );
}
