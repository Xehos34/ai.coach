import { Page } from '@playwright/test';
import session from './session.json' with { type: 'json' };

/**
 * Install all network mocks + Telegram WebApp globals for E2E tests.
 * Must be called BEFORE page.goto() so initScript runs before app bootstrap.
 */
export async function installMocks(page: Page) {
  // Block the real Telegram WebApp script — replace with a mock that sets up
  // window.Telegram and TelegramWebviewProxy for components + the SDK.
  await page.route('**/telegram.org/js/telegram-web-app.js', async (route) => {
    const initData = 'user=%7B%22id%22%3A123456%2C%22first_name%22%3A%22Pablo%22%7D&auth_date=1713100000&hash=mockhash123&signature=mocksig123';
    const themeParamsJson = JSON.stringify({ bg_color: '#ffffff', text_color: '#000000' });

    // This script runs synchronously before the app JS.
    // It sets up everything the @telegram-apps/sdk-react needs:
    // 1. sessionStorage 'e2e-auth' to bypass retrieveLaunchParams in main.tsx
    // 2. sessionStorage 'tapps/launchParams' for SDK components that call retrieveLaunchParams
    // 3. window.Telegram.WebApp for components using the old global
    // 4. window.TelegramWebviewProxy for SDK env detection
    const mockScript = `
      (function() {
        // E2E auth bypass — main.tsx checks this before calling retrieveLaunchParams
        // Must use structurally valid JWTs or supabase.auth.setSession() rejects them
        sessionStorage.setItem('e2e-auth', JSON.stringify({
          access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLWUyZSIsInJvbGUiOiJhdXRoZW50aWNhdGVkIiwiaXNzIjoic3VwYWJhc2UiLCJpYXQiOjE3MTMxMDAwMDAsImV4cCI6MjcxMzEwMDAwMCwidXNlcl9tZXRhZGF0YSI6eyJmaXJzdF9uYW1lIjoiUGFibG8ifX0.bW9ja3NpZ25hdHVyZTEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MA',
          refresh_token: 'mock-refresh-token',
        }));

        // SDK launch params storage (tapps/launchParams)
        var launchStr = 'tgWebAppPlatform=android&tgWebAppThemeParams=${encodeURIComponent(themeParamsJson)}&tgWebAppVersion=7.0&tgWebAppData=${encodeURIComponent(initData)}';
        sessionStorage.setItem('tapps/launchParams', JSON.stringify(launchStr));

        // Old-style WebApp global
        window.__swipeLog = [];
        window.Telegram = {
          WebApp: {
            initData: '${initData}',
            initDataUnsafe: { user: { id: 123456, first_name: 'Pablo' } },
            ready: function() {},
            expand: function() {},
            themeParams: JSON.parse('${themeParamsJson}'),
            setHeaderColor: function() {},
            setBackgroundColor: function() {},
            disableVerticalSwipes: function() { window.__swipeLog.push('disable'); },
            enableVerticalSwipes: function() { window.__swipeLog.push('enable'); },
            HapticFeedback: { impactOccurred: function() {}, notificationOccurred: function() {} },
            version: '7.0',
            platform: 'android',
            isVersionAtLeast: function() { return true; },
          },
        };

        // SDK env detection
        window.TelegramWebviewProxy = { postEvent: function() {} };
      })();
    `;
    await route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: mockScript,
    });
  });

  // Mock validate-telegram Edge Function
  await page.route('**/functions/v1/validate-telegram**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ access_token: 'mock-at', refresh_token: 'mock-rt' }),
    });
  });

  // Mock Supabase auth endpoints
  await page.route('**/auth/v1/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        user: { id: 'user-e2e', user_metadata: { first_name: 'Pablo' } },
        session: { access_token: 'mock-at', refresh_token: 'mock-rt' },
      }),
    });
  });

  // Mock workout_programs query (dashboard needs an active program)
  await page.route('**/rest/v1/workout_programs**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{
        id: 'prog-e2e',
        user_id: 'user-e2e',
        status: 'active',
        current_week: 1,
        weeks_duration: 8,
        program_name: 'E2E Program',
        start_date: '2026-04-08',
      }]),
    });
  });

  // workout_sessions mock: see stateful version after workout_sets (needs loggedSets in scope)

  // Mock workout_sets insert (set logging).
  // GAP 7 FIX: After a POST, the session refetch (triggered by invalidateQueries) must
  // return the updated session including the new set — otherwise optimistic data gets
  // overwritten by the stale fixture on refetch.
  const loggedSets: Record<string, unknown>[] = [];

  await page.route('**/rest/v1/workout_sets**', async (route) => {
    const method = route.request().method();
    if (method === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const newSet = { id: 'set-e2e-1', completed: true, skipped: false, rpe: null, set_number: 1, ...body };
      loggedSets.push(newSet);
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(newSet),
      });
      return;
    }
    if (method === 'PATCH') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      // Update existing set (uncheck or RPE update)
      if (loggedSets.length > 0) {
        Object.assign(loggedSets[0], body);
      }
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(loggedSets[0] ?? {}) });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(loggedSets) });
  });

  // Override workout_sessions mock to return updated session after sets are logged
  await page.route('**/rest/v1/workout_sessions**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (method === 'PATCH' || method === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...session, status: 'in_progress', started_at: new Date().toISOString() }),
      });
      return;
    }
    if (url.includes('status=eq.completed')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([{
          ...session,
          status: 'completed',
          completed_at: new Date().toISOString(),
          duration_minutes: 42,
        }]),
      });
      return;
    }
    if (url.includes('workout_exercises%28count%29')) {
      const dashboardSession = {
        id: session.id,
        day_name: session.day_name,
        day_number: session.day_number,
        week_number: session.week_number,
        status: session.status,
        workout_exercises: [{ count: session.workout_exercises.length }],
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([dashboardSession]),
      });
      return;
    }
    if (url.includes('id=eq.')) {
      // Return updated session with logged sets merged in
      const updatedSession = {
        ...session,
        workout_exercises: session.workout_exercises.map((we: Record<string, unknown>) => ({
          ...we,
          workout_sets: we.id === 'we-1' ? loggedSets : [],
        })),
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(updatedSession),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([session]),
    });
  });

  // Mock rest_timers — track whether a timer has been created so GET returns
  // empty until after the first POST (prevents Rest sheet from blocking RPE buttons).
  let restTimerActive = false;
  await page.route('**/rest/v1/rest_timers**', async (route) => {
    if (route.request().method() === 'POST') {
      restTimerActive = true;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'timer-e2e',
          expires_at: new Date(Date.now() + 90_000).toISOString(),
          rest_seconds: 90,
          user_id: 'user-e2e',
          skipped: false,
          notified_at: null,
        }),
      });
      return;
    }
    if (route.request().method() === 'PATCH') {
      restTimerActive = false; // skip or deactivate
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
      return;
    }
    // GET: return active timer only while one is active
    if (restTimerActive) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'timer-e2e',
          expires_at: new Date(Date.now() + 90_000).toISOString(),
          rest_seconds: 90,
          skipped: false,
          notified_at: null,
        }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // Mock RPCs
  await page.route('**/rest/v1/rpc/get_recommended_weight', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '102.5' });
  });
  await page.route('**/rest/v1/rpc/finalize_workout_session', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ session_id: 'sess-e2e-1', new_prs_count: 1, new_pr_exercise_ids: ['ex-1'] }]),
    });
  });
  await page.route('**/rest/v1/rpc/hybrid_exercise_search', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  // Mock strength_benchmarks (PR lookup)
  await page.route('**/rest/v1/strength_benchmarks**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ session_id: 'sess-e2e-1' }]),
    });
  });

  // Mock Supabase realtime websocket — just absorb it
  await page.route('**/realtime/v1/**', async (route) => {
    await route.abort();
  });

  // Mock user_profiles
  await page.route('**/rest/v1/user_profiles**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ user_id: 'user-e2e', first_name: 'Pablo' }]),
    });
  });
}

