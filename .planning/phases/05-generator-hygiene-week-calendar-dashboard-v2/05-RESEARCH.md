# Phase 5: Generator Hygiene + Week Calendar + Dashboard v2 — Research

**Researched:** 2026-04-15
**Domain:** Supabase (schema + SQL fns + RLS) · Deno Edge Function (generate-program persistence) · React Mini App (Tailwind/shadcn/React-Query/date-fns)
**Confidence:** HIGH (all answers backed by direct code reads — paths + line refs below)

## Summary

Phase 5 is ~70% plumbing, 30% UX. The **generator fix is small and surgical**: the persistence helper already exists (`supabase/functions/generate-program/index.ts::persistProgram`, lines 101–234) and is *transactional in spirit* (manual rollback on error). Three holes: (1) every `sessionRows` push at line 142–152 sets no `scheduled_date`; (2) no "archive previous active program" step before `insert` at line 123; (3) no DB-level unique guard. All three are one-migration + ~30-line-patch fixes.

The **dashboard widgets are all derivable from existing tables** — no new data capture required. `strength_benchmarks` (001, line 519) already stores one row per session per exercise with `estimated_1rm` and a `session_id` FK (added in 011), so PRs just need a query. `calculate_e1rm` is already a SQL function (referenced in 009). Streak is already client-side in `useStreak.ts`. Muscle recovery is the only non-trivial new SQL.

The **week calendar is trivial once `scheduled_date` is populated** — a single range query mirroring `useToday`'s shape.

**Primary recommendation:** Split into 5 plans, generator-first so the dashboard has clean data to consume. Use **one umbrella `get_dashboard_summary(user_id, week_start date)` RPC** for stat tiles + volume bars + heatmap (single round-trip, single cache key), and keep `get_muscle_recovery` and the PR list as separate RPCs (different cadence, different cache keys).

## User Constraints (from CONTEXT.md)

### Locked Decisions (verbatim)

**Generator hygiene (GEN-HYG-*)**
- Every generated session MUST have a `scheduled_date` computed from `user_profiles.available_days` + program `start_date` + `week_number` + `day_number`.
- Weekday layout user-controlled. Default for 4-day frequency = Mon/Tue/Thu/Fri. Store on `user_profiles.available_days` as jsonb array `[0..6]` if not already there; default written at onboarding.
- Auto-archive previous active program on new generation — same transaction.
- DB-level guard: `CREATE UNIQUE INDEX ... ON workout_programs(user_id) WHERE status='active'`. Violation = generator bug, fail loud.

**Week Calendar (CAL-*)**
- Mon–Sun horizontal strip below START button.
- Day cells: weekday, date, state pill (scheduled/rest/in-progress/completed), session short name.
- Tap → `/sessions/:id` or empty rest-day sheet.
- Reschedule v1 = long-press or "⋯" menu → "Move to…" sheet listing the 6 other weekdays; PATCH `workout_sessions.scheduled_date`.
- NEVER reschedule a completed session. NO drag-to-reschedule in v1.

**Dashboard widgets (DASH-*)**
- 3 stat tiles: this-week workouts, volume (kg), new PRs.
- 7 volume bars (Mon–Sun); today highlighted; empty = dim.
- 4-week × 7-day consistency heatmap (28 cells); streak derived from tail.
- Top 4 PRs by estimated 1RM, sorted by recency, "New!" badge if current week.
- Last 3 Recent Workouts (name, duration, volume, muscle tags, PR badge).
- NO leaderboard, NO XP chrome (Phase 7).

**Muscle Map (DASH-06)**
- Server fn `get_muscle_recovery(p_user_id uuid) returns jsonb`.
- Per muscle: `soreness = volume_kg * exp(-hours_since / 24)`, normalized by trailing-30d p90 per-muscle.
- Half-life = 24h (`exp(-48/24) ≈ 0.135`). Single constant.

**Visual theme**
- Palette locked: `bg=#0A0E17, surface=#111827, card=#151D2E, border=#1E2A3F, accent=#00E5A0, purple=#6366F1, warn=#F59E0B, red=#EF4444, text=#F1F5F9, muted=#94A3B8, dim=#475569`.
- Apply via Tailwind `extend` + shared CSS tokens. No per-component hardcoding.
- Keep system font stack; `font-mono` for numeric values.
- Mockups are palette+widget reference, NOT pixel-perfect spec.

### Claude's Discretion
- Exact Tailwind token names + shadcn primitive choices.
- Whether to cache `get_muscle_recovery` per request (recommend: yes, per React-Query key).
- `date-fns` `startOfWeek({ weekStartsOn: 1 })` — yes, matches training convention.
- Backfill delivery: one-shot migration SQL vs. script vs. edge fn (recommend: idempotent SQL DO-block in migration).
- Dashboard.tsx rewrite vs. incremental extension — planner's call (recommend: incremental, `useToday` reused).

### Deferred (OUT OF SCOPE)
- Leaderboard, XP/streak chrome → Phase 7
- Coach chat tab, set-row redesign → Phase 6
- Drag-to-reschedule → post-Phase-7
- Nutrition tiles, weight chart → Phase 8

## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| GEN-HYG-01 | Every generated session has `scheduled_date` populated | RQ1 — patch in `index.ts::persistProgram`, compute in loop |
| GEN-HYG-02 | New active program auto-archives prior active program | RQ1 — prepend to `persistProgram` before the INSERT |
| GEN-HYG-03 | DB-level unique partial index on `workout_programs(user_id) WHERE status='active'` | RQ2 — migration 012 draft below |
| CAL-01 | Week calendar strip renders Mon–Sun with day state pills | RQ5 — single range query |
| CAL-02 | Tap navigates to session or rest-day sheet | React route already wired in `03-*` |
| CAL-03 | Reschedule "move to…" menu updates `scheduled_date` | RQ6 — RLS already permits; no triggers |
| DASH-01 | 3 stat tiles (workouts, volume, PRs) | RQ4 — umbrella RPC |
| DASH-02 | 7-day volume bars | RQ4 — included in umbrella |
| DASH-03 | 4-week heatmap + streak | RQ4/9 — streak already in `useStreak.ts` |
| DASH-04 | Top-4 PRs list with "New!" badge | RQ8 — `strength_benchmarks` already populated |
| DASH-05 | Recent Workouts (last 3) | one query joining sessions + sets aggregate |
| DASH-06 | Muscle recovery map via `get_muscle_recovery` | RQ3 — full SQL draft below |
| DASH-07 | Theme tokens applied consistently | RQ7 — Tailwind `extend` + CSS vars |

---

## RQ1: Generator persistence fix — scheduled_date + auto-archive

### Current behaviour

The pipeline is split across `orchestrator.ts` (pure compute) and `index.ts` (IO + persistence). **There is no step-6 persistence file** — `06-compute-nutrition.ts` is a compute step. Persistence lives in `supabase/functions/generate-program/index.ts::persistProgram` (lines 101–234).

**Where scheduled_date is missing — `index.ts:142-152`:**

```typescript
for (const wk of program.weeks) {
  for (const s of wk.sessions) {
    sessionKeyToIdx.push(`${wk.week_number}:${s.session_number}`);
    sessionRows.push({
      program_id: programId,
      user_id: userId,
      day_name: `Week ${wk.week_number} Day ${s.session_number}`,
      day_number: s.day_of_week ?? s.session_number,
      week_number: wk.week_number,
      status: 'scheduled',
      duration_minutes: s.estimated_duration_min ?? null,
      notes: wk.is_deload ? 'Deload week' : null,
      // ❌ no scheduled_date
    });
  }
}
```

**Inputs available at this point:**
- `program.weeks[].week_number` (1-indexed)
- `program.weeks[].sessions[].session_number` (1-indexed within week; may not map to a weekday)
- `program.weeks[].sessions[].day_of_week` — present but uncertain semantics; Pablo's current fix proves it is not universally populated
- `programRow.start_date = new Date().toISOString().slice(0, 10)` (line 113)
- `profile.available_days` — present on the loaded profile row, but **NOT currently passed through** to `persistProgram`. `user_profiles.available_days` is `TEXT[]` (not jsonb — see schema at `001_initial_schema.sql:71`). Values in existing rows are day-name strings ("monday", "tuesday" …) based on onboarding code.

### Recommended fix

**Step A — normalize `available_days` into a numeric-weekday array at profile adapt time** (`index.ts:46-54`, `adaptProfileRow`). Map day names → 0..6 with Monday=1 convention matching JS `Date.getDay()` (Sunday=0). Fallback to Mon/Tue/Thu/Fri for a 4-day split, Mon/Wed/Fri for 3-day, Mon/Tue/Wed/Thu/Fri for 5-day, Mon–Sat for 6-day (locked default from CONTEXT).

**Step B — compute `scheduled_date` in the session loop:**

```typescript
// At top of persistProgram, after programRow insertion:
const startDate = new Date(programRow.start_date + 'T00:00:00Z'); // UTC, DATE-only
const weekdays: number[] = profile.available_days_numeric ?? [1, 2, 4, 5]; // default MTuThF
// Align start_date to the first selected weekday on/after start_date:
function firstOccurrence(from: Date, dow: number): Date {
  const d = new Date(from);
  const delta = (dow - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + delta);
  return d;
}
function scheduledDateFor(weekNumber: number, sessionNumber: number): string {
  const dow = weekdays[(sessionNumber - 1) % weekdays.length];
  const anchor = firstOccurrence(startDate, dow);
  const d = new Date(anchor);
  d.setUTCDate(d.getUTCDate() + (weekNumber - 1) * 7);
  return d.toISOString().slice(0, 10);
}
```

Then inside the session loop push `scheduled_date: scheduledDateFor(wk.week_number, s.session_number)`.

**Note:** the planner must decide whether to trust `s.day_of_week` when present (HIGH confidence that it's set by `04-plan-volume.ts` for some sessions but not all — inspect `planVolume` output in a test). Safest v1: always compute from `available_days` + `session_number`, ignore `day_of_week`.

**Step C — auto-archive previous active program.** Prepend to `persistProgram` *before* the program INSERT at line 123:

```typescript
// Archive any existing active program for this user.
// Do this in the same function; if the downstream INSERTs fail, the rollback
// path already deletes the new program row — but archival is not rolled back.
// That's acceptable: archived state is a no-op for user UX, and the unique
// partial index (RQ2) would block re-archiving an already-archived row.
const { error: archiveErr } = await supabase
  .from('workout_programs')
  .update({ status: 'archived' })
  .eq('user_id', userId)
  .eq('status', 'active');
if (archiveErr) {
  throw new Error(`failed to archive previous active program: ${archiveErr.message}`);
}
```

`status` column is `VARCHAR(20) DEFAULT 'active'` with inline comment `-- active, completed, paused, abandoned`. **`archived` is not in the documented enum-comment**; we are introducing it. Either (a) extend the comment list and leave the column unrestricted (current state), or (b) add a CHECK constraint. Recommend (a) to avoid a schema migration lockstep; document new value in the migration 012 header.

**Atomicity note:** the existing rollback pattern in `persistProgram` is best-effort (lines 173–175, 227–229). Archive-then-insert is not transactional across statements in PostgREST. If the program INSERT fails after archive, the user has no active program until they retry. Acceptable tradeoff; alternative = one SQL function `upsert_program_with_archive` (heavier, can wait).

**Supabase client type surface:** the `SupabaseLike` interface at `index.ts:57-78` does not expose `.update()`. Add:
```typescript
update(vals: Record<string, unknown>): {
  eq(col: string, val: unknown): {
    eq(col: string, val: unknown): Promise<{ error: { message: string } | null }>;
  };
};
```

### One-shot backfill for existing null-date sessions

Idempotent DO-block (embed in migration 012):
```sql
DO $$
DECLARE
    r RECORD;
    v_dow INT[];
    v_dow_count INT;
    v_dow_pick INT;
    v_anchor DATE;
    v_delta INT;
BEGIN
    FOR r IN
        SELECT s.id, s.program_id, s.week_number, s.day_number,
               p.start_date,
               up.available_days
        FROM public.workout_sessions s
        JOIN public.workout_programs p ON p.id = s.program_id
        JOIN public.user_profiles up ON up.user_id = s.user_id
        WHERE s.scheduled_date IS NULL
    LOOP
        -- Map available_days text[] → int[] (0=Sun..6=Sat).
        SELECT ARRAY(
            SELECT CASE lower(d)
                WHEN 'sunday' THEN 0 WHEN 'monday' THEN 1 WHEN 'tuesday' THEN 2
                WHEN 'wednesday' THEN 3 WHEN 'thursday' THEN 4 WHEN 'friday' THEN 5
                WHEN 'saturday' THEN 6
            END
            FROM unnest(r.available_days) d
            WHERE lower(d) IN ('sunday','monday','tuesday','wednesday','thursday','friday','saturday')
        ) INTO v_dow;
        IF v_dow IS NULL OR array_length(v_dow, 1) IS NULL THEN
            v_dow := ARRAY[1,2,4,5]; -- Mon/Tue/Thu/Fri default
        END IF;
        v_dow_count := array_length(v_dow, 1);
        v_dow_pick := v_dow[((r.day_number - 1) % v_dow_count) + 1];
        v_delta := (v_dow_pick - EXTRACT(DOW FROM r.start_date)::INT + 7) % 7;
        v_anchor := r.start_date + v_delta;
        UPDATE public.workout_sessions
           SET scheduled_date = v_anchor + (r.week_number - 1) * 7
         WHERE id = r.id;
    END LOOP;
END $$;
```

## RQ2: Unique partial index

### Current state
- **No existing unique partial index** on `workout_programs`. `Grep` for `CREATE UNIQUE INDEX.*workout_programs` returns zero hits.
- Existing indexes on `workout_programs`: probably only the PK (no explicit `idx_programs_*` found in 001). Phase 3 migrations (006–011) do not touch this table.
- **Next migration number: 012** (011 is the last Phase 3 migration).

### Draft SQL — `012_phase5_generator_hygiene.sql`

```sql
-- Migration 012 - Phase 5 generator hygiene
-- Enforce at most one active program per user; backfill scheduled_date on sessions.

-- 1. Auto-archive any duplicate active programs from history, keeping the most recent.
UPDATE public.workout_programs p
   SET status = 'archived'
  FROM (
      SELECT id
        FROM (
            SELECT id, user_id, status,
                   ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY start_date DESC, created_at DESC) AS rn
              FROM public.workout_programs
             WHERE status = 'active'
        ) t
       WHERE rn > 1
  ) losers
 WHERE p.id = losers.id;

-- 2. Unique partial index - at most one active program per user.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_active_program_per_user
    ON public.workout_programs (user_id)
    WHERE status = 'active';

-- 3. Backfill null scheduled_date on existing sessions (see DO-block in RQ1).
--    ... [DO-block from RQ1] ...
```

**Rollback safety:** the pre-backfill UPDATE in step 1 is required — without it, step 2 will error immediately on any user with multiple active programs in prod. Run step 1 even if we believe Pablo's DB is clean.

## RQ3: `get_muscle_recovery` — SQL design

### Data sources
- `workout_sets.weight_kg`, `reps`, `logged_at`, `completed=true`, `skipped=false`
- `workout_sets.workout_exercise_id` → `workout_exercises.exercise_id` → `exercises.muscle_group_primary` + `exercises.muscle_groups_secondary` (TEXT[], **plural column name** — schema line 130)
- Session FK not needed; `workout_sets.logged_at` gives per-set time.

### Model
Per-muscle volume attribution:
- Primary muscle gets `weight_kg * reps * 1.0`
- Each secondary gets `weight_kg * reps * 0.5` (half weight — standard hypertrophy accounting; flag as `flag` in caveats if Pablo wants to tune later)

Soreness = `Σ (volume_i * exp(-hours_since_i / 24))` over all sets in last 72h (older contributes ≈0 anyway: `exp(-72/24) ≈ 0.050`).

Normalize per-muscle to 0–1 against that muscle's trailing-30-day p90 of session-level soreness peaks. If <7 distinct training days in 30d, fall back to unnormalized/clamped(0,1).

### Full draft — to land in migration 013 (separate from generator hygiene)

```sql
-- Migration 013 - muscle recovery function
CREATE OR REPLACE FUNCTION public.get_muscle_recovery(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    HALF_LIFE_H CONSTANT NUMERIC := 24.0;
    SECONDARY_WEIGHT CONSTANT NUMERIC := 0.5;
    NORM_DAYS CONSTANT INT := 30;
    MIN_DAYS_FOR_NORM CONSTANT INT := 7;
    v_result JSONB;
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    WITH set_muscle AS (
        -- Explode each set into (muscle, weighted_volume) rows.
        SELECT s.logged_at,
               EXTRACT(EPOCH FROM (NOW() - s.logged_at)) / 3600.0 AS hours_since,
               s.weight_kg * s.reps AS raw_volume,
               m.muscle,
               m.weight
        FROM public.workout_sets s
        JOIN public.workout_exercises we ON we.id = s.workout_exercise_id
        JOIN public.exercises e ON e.id = we.exercise_id
        CROSS JOIN LATERAL (
            SELECT e.muscle_group_primary AS muscle, 1.0::NUMERIC AS weight
            UNION ALL
            SELECT unnest(e.muscle_groups_secondary), SECONDARY_WEIGHT
            WHERE e.muscle_groups_secondary IS NOT NULL
        ) m
        WHERE s.user_id = p_user_id
          AND s.completed = TRUE
          AND s.skipped = FALSE
          AND s.weight_kg IS NOT NULL
          AND s.reps IS NOT NULL
          AND s.logged_at > NOW() - INTERVAL '30 days'
    ),
    current_soreness AS (
        SELECT muscle,
               SUM(raw_volume * weight * EXP(-hours_since / HALF_LIFE_H)) AS soreness
        FROM set_muscle
        WHERE hours_since <= 72 -- beyond 72h exp decay is <5%, skip
        GROUP BY muscle
    ),
    daily_peaks AS (
        -- Daily soreness peak per muscle over last 30 days, evaluated
        -- at end-of-day. Gives us a p90 baseline.
        SELECT muscle,
               date_trunc('day', logged_at)::DATE AS day,
               SUM(raw_volume * weight) AS day_volume
        FROM set_muscle
        GROUP BY muscle, day
    ),
    muscle_p90 AS (
        SELECT muscle,
               percentile_cont(0.9) WITHIN GROUP (ORDER BY day_volume) AS p90,
               COUNT(*) AS days_seen
        FROM daily_peaks
        GROUP BY muscle
    ),
    normalized AS (
        SELECT cs.muscle,
               CASE
                   WHEN mp.days_seen < MIN_DAYS_FOR_NORM OR mp.p90 <= 0
                       THEN LEAST(cs.soreness / 10000.0, 1.0) -- fallback scale
                   ELSE LEAST(cs.soreness / mp.p90, 1.0)
               END AS soreness_0_1
        FROM current_soreness cs
        LEFT JOIN muscle_p90 mp USING (muscle)
    )
    SELECT COALESCE(
        jsonb_object_agg(muscle, ROUND(soreness_0_1::NUMERIC, 3)),
        '{}'::JSONB
    )
    INTO v_result
    FROM normalized;

    RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_muscle_recovery(UUID) TO authenticated;
```

**Notes:**
- Returns `{ "chest": 0.72, "back": 0.31, ... }`; missing muscle = recovered / no recent work → client shows neutral color.
- `ROUND(x::NUMERIC, 3)` keeps JSON small.
- The `CROSS JOIN LATERAL ... UNION ALL` pattern correctly handles NULL `muscle_groups_secondary` (the `WHERE ... IS NOT NULL` guards `unnest`).
- Fallback scale `10000.0` is rough — 10,000 kg·reps in trailing 72h is a lot. Planner may want to tune after seeing real values.

**Performance:** one user, 30 days of sets ≈ low-thousands of rows worst case. Should return in <50ms. If this grows, add a materialized view keyed on (user_id, day).

## RQ4: Dashboard aggregates — one umbrella RPC or N hooks?

### Comparison

| Approach | Latency | Cacheability | Reuse | Complexity |
|----------|---------|--------------|-------|------------|
| **N separate hooks** (one per widget) | 4–5 round trips on first load; parallel = ~equal to slowest | Per-query key, fine-grained invalidation (e.g., "just refresh volume"). | Each hook independently reusable. | Low — each hook is 10-line `useQuery` mirroring `useToday` |
| **One umbrella `get_dashboard_summary(user_id, week_start)`** | 1 round trip, ~50ms server-side | Single cache key; any mutation invalidates whole thing. | Impossible to reuse parts in other views. | Medium — SQL function must be maintained as widgets evolve |
| **Hybrid** (RPC for interlinked aggregates, separate hooks for PRs + recovery) | 2 round trips | Best of both. | PR list & recovery reusable on other pages (Phase 6 coach context, Phase 8 progress page). | Low-medium |

### Recommendation: **Hybrid**

- **`get_dashboard_summary(p_user_id uuid, p_week_start date)` RPC** returns jsonb with:
  - `stat_tiles: { workouts_count, total_volume_kg, new_prs_count }` for [week_start, week_start+7)
  - `volume_bars: [{ day, volume_kg }]` — 7 rows Mon–Sun, zero-filled
  - `heatmap: [{ day, has_session }]` — 28 rows, oldest→newest
- **Separate `usePersonalRecords(userId)`** — selects `strength_benchmarks` joined with `exercises` (top 4 by `one_rep_max_kg` DESC, ordered by `benchmark_date` DESC). Reusable on Phase 6 coach chat's "lift history" panel.
- **Separate `useMuscleRecovery(userId)`** — calls `get_muscle_recovery` RPC. Reusable on Phase 6 session-start screen.
- **Separate `useRecentWorkouts(userId, limit=3)`** — simple select + aggregation; different cache invalidation cadence from the week widget (only changes when a session completes).

**Invalidation plan (Active Workout → Dashboard):**
- On session complete (existing `finalize_workout_session` call): `queryClient.invalidateQueries({ queryKey: ['dashboard'] })` — prefix match covers all.

### `get_dashboard_summary` sketch

```sql
CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
    p_user_id UUID,
    p_week_start DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_week_end DATE := p_week_start + 7;
    v_heatmap_start DATE := p_week_start - 21; -- 4 weeks total
BEGIN
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
        RAISE EXCEPTION 'permission denied';
    END IF;

    RETURN jsonb_build_object(
        'stat_tiles', (
            SELECT jsonb_build_object(
                'workouts_count', COUNT(*) FILTER (WHERE s.status = 'completed'),
                'total_volume_kg', COALESCE(SUM(ws.weight_kg * ws.reps) FILTER (
                    WHERE ws.completed = TRUE AND ws.skipped = FALSE), 0),
                'new_prs_count', (
                    SELECT COUNT(*) FROM public.strength_benchmarks sb
                    WHERE sb.user_id = p_user_id
                      AND sb.benchmark_date >= p_week_start
                      AND sb.benchmark_date < v_week_end
                )
            )
            FROM public.workout_sessions s
            LEFT JOIN public.workout_exercises we ON we.session_id = s.id
            LEFT JOIN public.workout_sets ws ON ws.workout_exercise_id = we.id
            WHERE s.user_id = p_user_id
              AND s.scheduled_date >= p_week_start
              AND s.scheduled_date < v_week_end
        ),
        'volume_bars', (
            SELECT jsonb_agg(
                jsonb_build_object('day', d::DATE, 'volume_kg', COALESCE(v, 0))
                ORDER BY d
            )
            FROM generate_series(p_week_start, v_week_end - 1, '1 day'::INTERVAL) d
            LEFT JOIN LATERAL (
                SELECT SUM(ws.weight_kg * ws.reps) AS v
                FROM public.workout_sessions s
                JOIN public.workout_exercises we ON we.session_id = s.id
                JOIN public.workout_sets ws ON ws.workout_exercise_id = we.id
                WHERE s.user_id = p_user_id
                  AND s.scheduled_date = d::DATE
                  AND s.status = 'completed'
                  AND ws.completed = TRUE
                  AND ws.skipped = FALSE
            ) sub ON TRUE
        ),
        'heatmap', (
            SELECT jsonb_agg(
                jsonb_build_object('day', d::DATE, 'has_session', has_completed)
                ORDER BY d
            )
            FROM generate_series(v_heatmap_start, v_week_end - 1, '1 day'::INTERVAL) d
            LEFT JOIN LATERAL (
                SELECT EXISTS(
                    SELECT 1 FROM public.workout_sessions s
                    WHERE s.user_id = p_user_id
                      AND s.scheduled_date = d::DATE
                      AND s.status = 'completed'
                ) AS has_completed
            ) sub ON TRUE
        )
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(UUID, DATE) TO authenticated;
```

## RQ5: Week calendar data shape

### Minimum query
`scheduled_date BETWEEN startOfWeek(Mon) AND endOfWeek(Sun)` returning `id, scheduled_date, status, day_name, day_number, week_number`.

```typescript
const { data } = await supabase
  .from('workout_sessions')
  .select('id, scheduled_date, status, day_name, day_number, week_number')
  .eq('user_id', userId)
  .gte('scheduled_date', format(weekStart, 'yyyy-MM-dd'))
  .lte('scheduled_date', format(weekEnd, 'yyyy-MM-dd'))
  .order('scheduled_date', { ascending: true });
```

### PostgREST ambiguity check

`useToday.ts:55` hit the two-FK ambiguity because of the embed `workout_exercises!workout_exercises_session_id_fkey(count)`. **The week calendar query embeds nothing** — no FK embed is used, just scalar columns. **No ambiguity risk.** If we later want to embed exercise count per session (to show `4 exercises` on hover), reuse the exact same `!workout_exercises_session_id_fkey(count)` disambiguator.

### Zero-fill with date-fns

```typescript
import { startOfWeek, endOfWeek, eachDayOfInterval } from 'date-fns';
const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
const days = eachDayOfInterval({ start: weekStart, end: weekEnd }); // 7 Date objects
// zip with fetched sessions by scheduled_date string match
```

Extract this as `features/dashboard/fillDateRange.ts` — reused by volume bars + heatmap per CONTEXT specifics.

## RQ6: Reschedule UX plumbing — RLS + triggers

### RLS status — HIGH confidence

From `002_rls_policies.sql:85-97`:
```sql
CREATE POLICY "sessions_update_own" ON public.workout_sessions
    FOR UPDATE USING (auth.uid() = user_id);
```
User can freely update any column on their own session rows. A plain PATCH `{ scheduled_date: 'YYYY-MM-DD' }` will succeed.

### Triggers — none

`Grep` for `CREATE TRIGGER` across all migrations: zero hits on `workout_sessions`. No `updated_at` trigger either. No conflict.

### Guard "don't reschedule completed"
Enforce client-side (UI hides "move to…" menu on completed cells) **AND** server-side via a RPC to keep it honest:

```sql
CREATE OR REPLACE FUNCTION public.reschedule_session(
    p_session_id UUID,
    p_new_date DATE
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status TEXT; v_user UUID;
BEGIN
    SELECT status, user_id INTO v_status, v_user
    FROM public.workout_sessions WHERE id = p_session_id;
    IF v_user IS NULL THEN RAISE EXCEPTION 'not found'; END IF;
    IF auth.uid() IS NOT NULL AND auth.uid() <> v_user THEN
        RAISE EXCEPTION 'permission denied'; END IF;
    IF v_status = 'completed' THEN
        RAISE EXCEPTION 'cannot reschedule completed session'; END IF;
    UPDATE public.workout_sessions
       SET scheduled_date = p_new_date,
           status = 'rescheduled'
     WHERE id = p_session_id;
END; $$;
```
Planner's call whether to use this RPC or raw PATCH. Recommend RPC — the `completed` guard is a real product rule, not a UI nicety.

**Note:** setting `status = 'rescheduled'` here contradicts the existing enum-comment that lists `rescheduled` as a terminal state. Check: does `useStreak.ts:24` break the streak on `'rescheduled'`? Yes (line 24 comment "'rescheduled' / 'skipped' break the streak too"). So a user rescheduling a day to later in the week would *break their streak* — probably not the desired UX. **Recommendation: keep `status = 'scheduled'` after reschedule; only change `scheduled_date`.** Update the enum-comment to remove `rescheduled` from the "break streak" branch, or keep `rescheduled` reserved for *cancelled and not re-scheduled*.

This is a **decision for the planner/user** — flagged in Risks.

## RQ7: Tailwind theme tokens

### Current state — `mini-app/tailwind.config.ts` + `src/styles/globals.css`

The project **already uses CSS custom properties** as the single source of truth; `tailwind.config.ts:7-19` maps all color names to `var(--xxx)`. `globals.css:6-26` defines the actual hex values and reads Telegram theme vars as dynamic overrides.

Current light-mode defaults are **not aligned with the locked dark palette** (`--background: #ffffff`).

### Recommendation — both, no per-component hardcoding

1. **Swap the `:root` block in `globals.css`** to the locked Phase 5 palette. Remove Telegram theme-var fallbacks (dark mockup is the design; Telegram's light theme would clash).
2. **Extend `tailwind.config.ts`** with semantic aliases for palette values not currently tokenized:
   ```ts
   extend: {
     colors: {
       // existing...
       accent: { DEFAULT: 'var(--accent)', foreground: 'var(--accent-foreground)' },
       'accent-purple': 'var(--accent-purple)',
       surface: 'var(--surface)',
       warn: 'var(--warn)',
       dim: 'var(--dim)',
     },
     fontFamily: {
       mono: ['ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace'],
     },
   }
   ```
3. Update `globals.css` to set these vars:
   ```css
   :root {
     --background: #0A0E17;
     --foreground: #F1F5F9;
     --surface: #111827;
     --card: #151D2E;
     --card-foreground: #F1F5F9;
     --border: #1E2A3F;
     --muted: #151D2E;
     --muted-foreground: #94A3B8;
     --primary: #00E5A0;
     --primary-foreground: #0A0E17;
     --secondary: #111827;
     --secondary-foreground: #F1F5F9;
     --accent: #00E5A0;
     --accent-foreground: #0A0E17;
     --accent-purple: #6366F1;
     --warn: #F59E0B;
     --destructive: #EF4444;
     --destructive-foreground: #F1F5F9;
     --dim: #475569;
     --ring: #00E5A0;
   }
   ```
4. Audit existing Phase-3 components for any hardcoded hex — `ctx_search '#[0-9a-fA-F]{3,6}'` in `mini-app/src/`. Replace with tokens.

**Risk:** existing Phase-3 pages were designed against a light/Telegram theme. All shadcn primitives consume these tokens, so the swap is mostly free — but `ErrorBoundary.tsx` and any status color usage (green/red for completed/skipped) may need re-tuning for contrast on `#0A0E17`. Quick QA pass required.

## RQ8: Personal Records query

### Storage — already in place

`strength_benchmarks` (schema line 519) + migration 011 adds `session_id UUID REFERENCES workout_sessions(id)`. Migration 009's `finalize_workout_session` already:
- Picks best set per exercise from the session
- Inserts one row into `strength_benchmarks` with `estimated=true, one_rep_max_kg, source_weight_kg, source_reps, benchmark_date = CURRENT_DATE`
- Returns `is_new_pr` so the Active Workout finish UI can badge it

`workout_sets` has **no `is_pr` column** — PRs are attributed by comparing to prior `strength_benchmarks` rows (see `009:62-69`). Correct design; we just query that table.

### Top-4 query

```typescript
// features/dashboard/usePersonalRecords.ts
export function usePersonalRecords(userId: string | undefined) {
  return useQuery({
    queryKey: ['dashboard', 'prs', userId],
    enabled: !!userId,
    queryFn: async () => {
      // Latest PR per exercise, top 4 by 1RM.
      const { data, error } = await supabase
        .from('strength_benchmarks')
        .select(`
          id, one_rep_max_kg, source_weight_kg, source_reps, benchmark_date,
          exercises ( id, name, muscle_group_primary )
        `)
        .eq('user_id', userId)
        .order('benchmark_date', { ascending: false })
        .limit(50); // over-fetch so we can dedup per exercise client-side
      if (error) throw error;
      // Keep latest row per exercise_id, then sort by 1RM, take 4.
      const seen = new Map();
      for (const r of (data ?? [])) {
        const eid = r.exercises?.id;
        if (eid && !seen.has(eid)) seen.set(eid, r);
      }
      return [...seen.values()]
        .sort((a, b) => Number(b.one_rep_max_kg) - Number(a.one_rep_max_kg))
        .slice(0, 4);
    },
  });
}
```

"New!" badge: row's `benchmark_date >= startOfWeek(Monday)`. Cheaper than re-computing on server.

Alternative (pure-SQL, one round trip): a `get_personal_records(p_user_id, p_limit=4)` RPC using `DISTINCT ON (exercise_id) ... ORDER BY exercise_id, benchmark_date DESC` in a CTE, then outer select `ORDER BY one_rep_max_kg DESC LIMIT 4`. Cleaner but opaque from client — matter of taste. **Recommend the client-side dedup** above for v1 (simpler, `strength_benchmarks` is small per user).

## RQ9: Consistency heatmap / streak

- **Streak is already client-side** in `mini-app/src/features/dashboard/useStreak.ts` — walks `workout_sessions` last 14 days, breaks on first non-`completed` scheduled day. Keep as-is for v1.
- **Heatmap** uses the `heatmap` field from `get_dashboard_summary` RPC (see RQ4). Computing it twice (once for heatmap, once for streak via useStreak) is slightly wasteful — acceptable for v1, both queries are cheap.
- **Phase 7 consideration:** once XP/streak moves to header chrome, consolidate into a single `get_header_stats` RPC.

---

## Proposed plan breakdown (for gsd-planner)

Dependencies flow strictly top-to-bottom. Each plan should end with its own wave-0 test scaffold.

1. **05-01-PLAN.md — Generator hygiene + migration 012**
   *Scope:* patch `supabase/functions/generate-program/index.ts::persistProgram` to compute `scheduled_date` + archive previous active; author migration 012 (unique partial index + backfill DO-block + archive-dup cleanup); extend `SupabaseLike` with `.update()`; unit test via existing `index.test.ts` stub; deploy.
   *Dependencies:* none (purely fixes in place).
   *Requirements:* GEN-HYG-01, GEN-HYG-02, GEN-HYG-03.

2. **05-02-PLAN.md — Dashboard SQL surface (migration 013)**
   *Scope:* author `get_muscle_recovery`, `get_dashboard_summary`, `reschedule_session` RPCs in migration 013; SQL-level tests via `scripts/test-*.sh` mirroring Phase-1 pattern; verify with Pablo's real data.
   *Dependencies:* Plan 05-01 (needs populated `scheduled_date`).
   *Requirements:* DASH-01/02/03/06, CAL-03 (server half).

3. **05-03-PLAN.md — Theme swap**
   *Scope:* update `globals.css` + `tailwind.config.ts`; audit Phase-3 components for hardcoded colors; pass QA on all four existing pages.
   *Dependencies:* none; can run in parallel with 05-01/02.
   *Requirements:* DASH-07.

4. **05-04-PLAN.md — Week calendar + reschedule UX**
   *Scope:* `components/WeekCalendar.tsx`, `features/dashboard/useWeekSessions.ts`, "move to…" sheet using shadcn `Sheet`, wire `reschedule_session` RPC; tests for the weekday-arithmetic helper.
   *Dependencies:* 05-01 (needs scheduled_date), 05-02 (needs `reschedule_session` RPC), 05-03 (picks up tokens).
   *Requirements:* CAL-01, CAL-02, CAL-03 (client half).

5. **05-05-PLAN.md — Dashboard widgets (v2)**
   *Scope:* `features/dashboard/useDashboardSummary.ts`, `usePersonalRecords.ts`, `useMuscleRecovery.ts`, `useRecentWorkouts.ts`; widget components (`StatTiles`, `VolumeBars`, `Heatmap`, `PRList`, `RecentWorkoutsList`, `MuscleMap`); wire into `Dashboard.tsx` preserving existing `useToday`/`useStreak` behaviour; invalidation hook on session finish.
   *Dependencies:* 05-02 (RPCs), 05-03 (tokens), 05-04 (`WeekCalendar` placement).
   *Requirements:* DASH-01..DASH-06, CAL-01 composition.

**Total: 5 plans, ordered 1 → 2/3 (parallel) → 4 → 5.**

---

## Risks / unknowns

1. **`status = 'rescheduled'` vs. streak semantics.** The existing client-side streak (`useStreak.ts:24`) breaks on `'rescheduled'`. If reschedule_session writes that status, users lose their streak by simply moving a session. **Planner must decide:** (a) keep status `scheduled` and only change date — recommended; or (b) adjust `useStreak` to treat `rescheduled` → new-date rows as valid.

2. **`s.day_of_week` trust level.** `planVolume` may populate `day_of_week` on sessions. Ignoring it simplifies the scheduler but could diverge from the generator's structural intent (e.g., if the generator wants M/W/F spacing vs. M/T/W clustering). Recommend reading `04-plan-volume.ts` in Plan 05-01 planning to confirm.

3. **Muscle-recovery fallback constant (10000 kg·reps).** The "days_seen < 7" fallback scale is guesswork. Pablo's data may be calibrated after one week; planner should include a dev-only query to print current p90 values so the constant can be tuned before shipping.

4. **`archived` status enum.** New value not in the comment-documented enum. No CHECK constraint exists so writes succeed, but consumer code (n8n workflows, `useToday` at line 40) must be audited. `useToday` filters `in('status', ['active', 'generating', 'ready'])` — `archived` programs naturally fall out, safe. Audit n8n exported workflow JSON in `n8n/workflows/` for any `status='active'` filters before migrating.

5. **Mockup-to-product gap.** CONTEXT explicitly says mockups are reference only, but the 6 widgets are concrete deliverables. Planner should not let visual polish expand scope — time-box each widget.

6. **Atomicity of archive-then-insert.** Two-statement operation; failure between them leaves user program-less momentarily. Acceptable — the pipeline either succeeds fully or the user retries. Noted for the planner; NOT worth a SECURITY DEFINER wrapper in v1.

7. **Timezone handling.** All dates in DB are `DATE` (no TZ). JS `new Date().toISOString().slice(0,10)` returns UTC day, which at Pablo's TZ past 00:00 UTC could be off-by-one. Check `programRow.start_date` behaviour in 01-05 SUMMARY. Low-priority — Pablo is Europe/Madrid, already UTC+1/+2.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `available_days` stored as lowercase day-name strings ("monday"…) in production | RQ1 | Backfill DO-block's CASE statement misses rows; fall-through default fires; wrong weekdays selected |
| A2 | `planVolume`'s `session.day_of_week` is unreliable or absent on some sessions | RQ1 | We ignore a correct-already value; scheduler picks sub-optimal weekdays |
| A3 | `workout_sets.logged_at` is reliably set when `completed=true` | RQ3 | Muscle recovery undercounts; fallback to `workout_sessions.completed_at` needed |
| A4 | Pablo's prod DB has zero or one active-status program row per user after today's manual fix | RQ2 | Migration step 1 (dedup) runs and picks latest — safe either way; flagged only because "unknown state" |
| A5 | `strength_benchmarks` contains PRs for all logged sessions post-Phase-3 | RQ8 | PR widget appears empty for users with old-style data; add a backfill script if seen |
| A6 | Secondary-muscle volume-weight of 0.5 is correct for soreness modeling | RQ3 | Muscle map shows wrong-looking values; single constant tweak |

## Sources

### Primary (HIGH confidence — direct code reads)
- `supabase/functions/generate-program/index.ts:101-234` — persistProgram
- `supabase/functions/generate-program/orchestrator.ts:1-119` — pipeline sequence
- `supabase/migrations/001_initial_schema.sql:60-113, 120-168, 322-437, 519-532` — schema
- `supabase/migrations/002_rls_policies.sql:80-139` — RLS on sessions/exercises/sets
- `supabase/migrations/003_functions.sql:1-100` — function idiom
- `supabase/migrations/009_phase3_finalize_session_fn.sql:1-105` — PR attribution
- `supabase/migrations/011_phase3_strength_benchmarks_session.sql` — `session_id` FK
- `mini-app/src/features/dashboard/useToday.ts:1-84` — query pattern + ambiguity fix
- `mini-app/src/features/dashboard/useStreak.ts:1-30` — streak computation
- `mini-app/src/pages/Dashboard.tsx:1-177` — current page shape
- `mini-app/tailwind.config.ts:1-27` + `mini-app/src/styles/globals.css:1-30` — token system

### Secondary (MEDIUM — phase docs)
- `.planning/phases/05-generator-hygiene-week-calendar-dashboard-v2/05-CONTEXT.md` — scope
- `.planning/ROADMAP.md` Phase 5 — success criteria

## Metadata

**Confidence breakdown:**
- Generator fix: HIGH — read the exact function; patch sites are unambiguous.
- Migration 012 draft: HIGH — mirrors existing migration idiom; one-line DDL.
- `get_muscle_recovery`: MEDIUM — SQL is correct by inspection but normalization constants need real-data calibration.
- `get_dashboard_summary`: MEDIUM — logic verified against schema; performance untested.
- Theme swap: HIGH — existing system already uses CSS vars.
- Plan breakdown: HIGH — dependencies are naturally ordered.

**Research date:** 2026-04-15
**Valid until:** 2026-05-15 (30 days — stable area, no upstream churn expected)

---

## Post-research amendment (2026-04-15, late-day mockup v2 review)

User reviewed v1 mockups (neon/purple/glow) and two v2 mockups (gym-notebook aesthetic, DM Sans + Bitter, single teal accent) and approved v2 ("that's more like it"). Delta vs. the original CONTEXT + this research:

1. **Muscle Map → Muscle Work bars.** Drop the 48h decay soreness model + body silhouette. Replace with `get_muscle_work_7d(user_id) returns jsonb` — 7-day per-muscle volume + session count, rendered as a ranked horizontal-bar list. The q3 answer in this RESEARCH.md (soreness SQL) is deferred to a later phase.
2. **Theme tokens (q7 recommendation stands).** Palette values change: use `bg=#141517, raised=#1C1D21, elevated=#232428, stroke=#2E2F34, teal=#5EEAD4, orange=#FB923C, red=#F87171, t1..t4=#EDEDEF/#A1A1A8/#65656D/#45454C`. Typography: DM Sans (UI) + Bitter (display numbers). Load fonts via `<link>` in `index.html`.
3. **Plan breakdown unchanged** — 5 plans, but plan 05-02 "SQL functions" now ships `get_muscle_work_7d` instead of `get_muscle_recovery`; plan 05-05 widget implementation references v2 mockup as the layout reference.
4. **No bottom-plus button.** Existing Mini App bottom tabs stay (Home/Programs/Exercises/History) but restyle with outline SVG icons, no center-plus, teal accent on active tab.
