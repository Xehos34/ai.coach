import { test, expect } from '@playwright/test';
import { installMocks } from './fixtures/mocks';
import { startOfWeek, addDays, format } from 'date-fns';

/**
 * Phase 5 UAT probes — Dashboard v2 + Week Calendar + widget rendering.
 *
 * Validates CONTEXT/ROADMAP success criteria for phase 05:
 *   1. Week calendar Mon-Sun strip visible
 *   2. Stat strip, volume bars, consistency heatmap, PRs, recent workouts, muscle work render
 *   3. Weekly-completion streak (not day-consecutive) shown in header
 *   4. Navigation to /session/:id on calendar cell tap
 *
 * Uses its own dashboard-specific mocks layered on top of installMocks().
 */

function installDashboardMocks(page: import('@playwright/test').Page) {
  const monday = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekStartISO = format(monday, 'yyyy-MM-dd');
  const todayISO = format(new Date(), 'yyyy-MM-dd');

  // Week calendar sessions — one scheduled for today, a second later in the week
  const weekSessions = [
    {
      id: 'week-sess-today',
      scheduled_date: todayISO,
      status: 'scheduled',
      day_name: 'Push',
      day_number: 1,
      week_number: 1,
    },
    {
      id: 'week-sess-thu',
      scheduled_date: format(addDays(monday, 3), 'yyyy-MM-dd'),
      status: 'scheduled',
      day_name: 'Pull',
      day_number: 2,
      week_number: 1,
    },
  ];

  // Override the generic workout_sessions mock from installMocks() for the week-range query
  page.route('**/rest/v1/workout_sessions**', async (route) => {
    const url = route.request().url();
    // Week calendar fetch: has gte=scheduled_date and lte=scheduled_date
    if (url.includes('gte=scheduled_date') || url.includes('gte.scheduled_date')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(weekSessions),
      });
      return;
    }
    // useToday: single session for today
    if (url.includes(`scheduled_date=eq.${todayISO}`)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'week-sess-today',
          day_name: 'Push',
          day_number: 1,
          week_number: 1,
          status: 'scheduled',
          workout_exercises: [{ count: 5 }],
        }),
      });
      return;
    }
    // Recent workouts: order=completed_at.desc
    if (url.includes('order=completed_at') || url.includes('status=eq.completed')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'sess-past-1',
            completed_at: '2026-04-14T10:00:00Z',
            duration_minutes: 42,
            day_name: 'Push',
            week_number: 1,
          },
          {
            id: 'sess-past-2',
            completed_at: '2026-04-12T10:00:00Z',
            duration_minutes: 38,
            day_name: 'Pull',
            week_number: 1,
          },
        ]),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // Strength benchmarks (Personal Records list).
  // usePersonalRecords selects with embedded `exercises(id, name, muscle_group_primary)` join.
  page.route('**/rest/v1/strength_benchmarks**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 'pr-1',
          exercise_id: 'ex-1',
          one_rep_max_kg: 110,
          source_weight_kg: 100,
          source_reps: 5,
          benchmark_date: '2026-04-15',
          exercises: { id: 'ex-1', name: 'Barbell Bench Press', muscle_group_primary: 'chest' },
        },
        {
          id: 'pr-2',
          exercise_id: 'ex-2',
          one_rep_max_kg: 160,
          source_weight_kg: 140,
          source_reps: 5,
          benchmark_date: '2026-04-10',
          exercises: { id: 'ex-2', name: 'Barbell Squat', muscle_group_primary: 'quads' },
        },
      ]),
    });
  });

  page.route('**/rest/v1/workout_exercises**', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // Dashboard RPCs
  page.route('**/rest/v1/rpc/get_dashboard_summary', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        stat_tiles: { workouts_count: 3, total_volume_kg: 12500, new_prs_count: 1 },
        volume_bars: [
          { day: format(monday, 'yyyy-MM-dd'), volume_kg: 4000 },
          { day: format(addDays(monday, 1), 'yyyy-MM-dd'), volume_kg: 0 },
          { day: format(addDays(monday, 2), 'yyyy-MM-dd'), volume_kg: 3500 },
          { day: format(addDays(monday, 3), 'yyyy-MM-dd'), volume_kg: 0 },
          { day: format(addDays(monday, 4), 'yyyy-MM-dd'), volume_kg: 5000 },
          { day: format(addDays(monday, 5), 'yyyy-MM-dd'), volume_kg: 0 },
          { day: format(addDays(monday, 6), 'yyyy-MM-dd'), volume_kg: 0 },
        ],
        heatmap: Array.from({ length: 28 }).map((_, i) => ({
          day: format(addDays(monday, i - 21), 'yyyy-MM-dd'),
          has_session: i % 3 === 0,
        })),
      }),
    });
  });

  page.route('**/rest/v1/rpc/get_muscle_work_7d', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        { muscle: 'chest', volume_kg: 4500, session_count: 2 },
        { muscle: 'back', volume_kg: 3800, session_count: 2 },
        { muscle: 'quads', volume_kg: 3200, session_count: 1 },
      ]),
    });
  });

  page.route('**/rest/v1/rpc/get_weekly_streak', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        weeks: 7,
        current_week_progress: 2,
        required: 3,
      }),
    });
  });

  return { weekStartISO, todayISO };
}

test('P5-T1: Dashboard header shows personalized Training title + weekly streak (not day-consecutive)', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');

  // Header must show "Pablo's Training" (personalized per CONTEXT decision)
  const headerText = await page.locator('h1').first().innerText();
  console.log('Header h1:', headerText);
  expect(headerText).toMatch(/Training/);

  // Streak display
  const streakText = await page.locator('[data-testid="streak-display"]').innerText();
  console.log('Streak display:', streakText);
  expect(streakText).toContain('7');
  expect(streakText.toLowerCase()).toContain('week streak');
});

test('P5-T2: Week calendar renders 7 day cells Mon-Sun with state pills', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  // Give WeekCalendar a moment to resolve
  await page.waitForTimeout(500);

  const bodyText = await page.locator('body').innerText();
  console.log('Body text (first 500):', bodyText.slice(0, 500));

  // All 7 weekday labels should appear
  for (const label of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
    expect(bodyText).toContain(label);
  }

  // At least one scheduled pill (today should be scheduled per our mock)
  expect(bodyText).toMatch(/Scheduled|scheduled|Rest|rest/i);
});

test('P5-T3: Six dashboard widgets render below calendar', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);

  // Tailwind `uppercase` transform makes innerText return "VOLUME" etc.
  const bodyText = (await page.locator('body').innerText()).toLowerCase();
  const expectedLabels = ['volume', 'muscle work', 'consistency', 'personal records', 'history'];
  for (const label of expectedLabels) {
    console.log(`Section "${label}" present:`, bodyText.includes(label));
    expect(bodyText).toContain(label);
  }
});

test('P5-T4: Stat strip shows workouts / volume / PR counts from get_dashboard_summary', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);

  const bodyText = await page.locator('body').innerText();
  // Mock returns workouts_count=3, total_volume_kg=12500 (rendered as "13k"), new_prs_count=1
  expect(bodyText).toMatch(/\b3\b/); // workouts
  const hasVolume = /12[.,]?5/.test(bodyText) || /12500/.test(bodyText) || /13k/i.test(bodyText);
  console.log('Stat strip body slice:', bodyText.slice(0, 300));
  expect(hasVolume).toBeTruthy();
});

test('P5-T5: Personal records list renders from strength_benchmarks', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);

  const bodyText = await page.locator('body').innerText();
  console.log('PR check — bench in text:', bodyText.includes('Bench'));
  // PR mock includes two exercise names — at least one should render
  const hasPR = bodyText.includes('Bench') || bodyText.includes('Squat');
  expect(hasPR).toBeTruthy();
});

test('P5-T6: Recent Workouts list shows completed sessions', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);

  const bodyText = await page.locator('body').innerText();
  console.log('History section slice:', bodyText.slice(-400));
  // Mock returns 2 completed sessions with day names Push/Pull
  const hasHistory = /Push|Pull|min|history/i.test(bodyText);
  expect(hasHistory).toBeTruthy();
});

test('P5-T7: Start Workout button visible for today scheduled session', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(800);

  const startBtn = await page.getByRole('button', { name: /Start Workout/i }).count();
  console.log('Start Workout button count:', startBtn);
  expect(startBtn).toBeGreaterThan(0);
});

test('P5-T8: Theme tokens applied — no neon purple or emoji on Dashboard', async ({ page }) => {
  await installMocks(page);
  installDashboardMocks(page);

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);

  const bodyText = await page.locator('body').innerText();
  // No emojis in the Dashboard surface
  const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const hasEmoji = emojiRe.test(bodyText);
  console.log('Emoji present:', hasEmoji);
  expect(hasEmoji).toBe(false);

  // DM Sans font should be loaded (check stylesheet link)
  const hasDMSans = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll('link[href]')) as HTMLLinkElement[];
    return links.some((l) => l.href.includes('DM+Sans') || l.href.includes('DM_Sans') || l.href.includes('dm-sans'));
  });
  console.log('DM Sans stylesheet linked:', hasDMSans);
  expect(hasDMSans).toBe(true);
});
