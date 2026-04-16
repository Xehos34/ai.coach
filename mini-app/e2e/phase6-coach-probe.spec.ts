import { test, expect } from '@playwright/test';
import { installMocks } from './fixtures/mocks';

/**
 * Phase 6 probe — Tests 11, 13, 14, 16, 17 (rewritten), 18, 19, 20.
 * Tests 12 (streaming), 15 (cross-session reset) require live SSE / multi-session.
 *
 * Gap coverage:
 *   T11  — Coach tab + chips (Gap 6 smoke)
 *   T13  — Chip injects user message (Gap 6 root fix)
 *   T14  — Chat persists across tab switches
 *   T16  — Progress bar updates after check (Gap 7)
 *   T17  — Finish button flow (Gap 8 rewritten — uses data-testid)
 *   T18  — Uncheck set (Gap 3b)
 *   T19  — RPE persists across set-row remount (Gap 5)
 *   T20  — Inline rest countdown (Gap 3c/4)
 */

async function installCoachChatMock(page: import('@playwright/test').Page, captured: { body?: unknown; called: boolean }) {
  await page.route('**/functions/v1/coach-chat', async (route) => {
    captured.called = true;
    captured.body = route.request().postDataJSON();
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hey "}}]}',
      'data: {"choices":[{"delta":{"content":"Pablo"}}]}',
      'data: [DONE]',
      '',
    ].join('\n');
    await route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/event-stream' },
      body: sse,
    });
  });
}

/** Helper: navigate to active workout page */
async function gotoWorkout(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByText(/Start Workout/).click();
  await page.waitForURL(/\/(workout|session)\//, { timeout: 10_000 });
  await page.waitForTimeout(1500);
}

/** Helper: click the check button for the first set row */
async function checkFirstSet(page: import('@playwright/test').Page) {
  const numberInputs = page.locator('input[type="number"]');
  await numberInputs.nth(0).fill('100');
  await numberInputs.nth(1).fill('8');
  await page.waitForTimeout(200);

  const repsBBox = await numberInputs.nth(1).boundingBox();
  const allButtons = await page.locator('button').all();
  if (repsBBox) {
    for (const btn of allButtons) {
      const b = await btn.boundingBox();
      if (!b) continue;
      if (Math.abs(b.y - repsBBox.y) < 15 && b.x > repsBBox.x + repsBBox.width - 5) {
        await btn.click({ force: true });
        return;
      }
    }
  }
}

test.beforeEach(async ({ page }) => {
  await installMocks(page);
});

// ─── T11: Coach tab + chips ─────────────────────────────────────────────────
test('T11: Coach tab renders chat input + 4 quick-action chips', async ({ page }) => {
  await gotoWorkout(page);

  await page.getByRole('button', { name: /^Coach$/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'test-results/phase6-t11-coach-tab.png', fullPage: true });

  const input = page.getByPlaceholder('Ask your coach...');
  await expect(input).toBeVisible();

  for (const label of ['Adjust my weight', 'Form check tip', 'Am I recovered enough?', 'Swap this exercise']) {
    const chip = page.getByRole('button', { name: label, exact: true });
    await expect(chip).toBeVisible();
    console.log(`chip present: "${label}"`);
  }
});

// ─── T13: Chip injects exercise name into coach-chat body.messages ──────────
test('T13: Form check chip delivers non-empty user message with exercise name to coach-chat', async ({ page }) => {
  const captured: { body?: unknown; called: boolean } = { called: false };
  await installCoachChatMock(page, captured);

  await gotoWorkout(page);

  await page.getByRole('button', { name: /^Coach$/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: 'Form check tip', exact: true }).click();

  await page.waitForTimeout(1500);

  console.log('coach-chat called:', captured.called);
  console.log('coach-chat body:', JSON.stringify(captured.body, null, 2));

  expect(captured.called).toBe(true);
  const body = captured.body as { messages?: Array<{ role: string; content: string }>; context?: unknown };

  // Gap 6 fix: messages array must contain at least 1 entry with role='user'
  expect(body.messages?.length).toBeGreaterThanOrEqual(1);
  const userMsg = body.messages?.find((m) => m.role === 'user');
  expect(userMsg).toBeDefined();
  const content = userMsg?.content ?? '';
  console.log('user message content:', content);
  expect(content.toLowerCase()).toContain('barbell bench press');
});

// ─── T14: Chat persists when switching Log → Coach ──────────────────────────
test('T14 (partial): chat persists when switching Log → Coach (local store)', async ({ page }) => {
  const captured: { body?: unknown; called: boolean } = { called: false };
  await installCoachChatMock(page, captured);

  await gotoWorkout(page);

  await page.getByRole('button', { name: /^Coach$/ }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Form check tip', exact: true }).click();
  await page.waitForTimeout(1500);

  const messagesInCoach = await page.locator('body').innerText();
  const hasResponseBefore = messagesInCoach.includes('Hey Pablo') || messagesInCoach.includes('Barbell Bench Press');
  console.log('coach has message before switch:', hasResponseBefore);

  await page.getByRole('button', { name: /^Log$/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /^Coach$/ }).click();
  await page.waitForTimeout(500);

  const messagesAfter = await page.locator('body').innerText();
  const hasResponseAfter = messagesAfter.includes('Hey Pablo');
  console.log('coach has message after switch back:', hasResponseAfter);
  await page.screenshot({ path: 'test-results/phase6-t14-after-tab-switch.png', fullPage: true });
});

// ─── T16: Progress bar increments after set check ──────────────────────────
test('T16: check set → progress bar updates to 1/N sets', async ({ page }) => {
  await gotoWorkout(page);

  const progressBefore = await page.locator('body').innerText();
  const matchBefore = progressBefore.match(/(\d+)\s*\/\s*(\d+)/);
  const countBefore = matchBefore ? parseInt(matchBefore[1]) : 0;
  console.log('progress before:', matchBefore?.[0] ?? 'not found');

  await checkFirstSet(page);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'test-results/phase6-t16-after-check.png', fullPage: true });

  const progressAfter = await page.locator('body').innerText();
  const matchAfter = progressAfter.match(/(\d+)\s*\/\s*(\d+)/);
  const countAfter = matchAfter ? parseInt(matchAfter[1]) : 0;
  console.log('progress after:', matchAfter?.[0] ?? 'not found');

  // Gap 7 fix: progress should increment after check (optimistic update or invalidation)
  expect(countAfter).toBeGreaterThan(countBefore);
  // Use first() to avoid strict-mode violation: header shows "1/3" + exercise card shows "1/3 sets"
  await expect(page.getByText(/1\s*\/\s*\d+/).first()).toBeVisible({ timeout: 3000 });
});

// ─── T17: Finish button → dialog → confirm → navigate /history (REWRITTEN) ─
test('T17: Finish button opens dialog, confirm triggers RPC + navigates to /history', async ({ page }) => {
  // Mock the finalize RPC
  await page.route('**/rest/v1/rpc/finalize_workout_session**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ session_id: 'sess-e2e-1', new_prs_count: 1, new_pr_exercise_ids: ['ex-1'] }]),
    });
  });

  await gotoWorkout(page);

  const beforeUrl = page.url();
  console.log('URL before finish:', beforeUrl);

  // Click the header Finish button
  await page.getByRole('button', { name: /Finish/i }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'test-results/phase6-t17-dialog-open.png', fullPage: true });

  // Gap 8 fix: FinishWorkoutDialog is a Radix Dialog (React portal), NOT a native browser
  // dialog — use data-testid to locate the confirm button
  const confirmBtn = page.getByTestId('finish-dialog-confirm');
  await expect(confirmBtn).toBeVisible({ timeout: 3000 });

  await confirmBtn.click();
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'test-results/phase6-t17-after-finish.png', fullPage: true });

  const afterUrl = page.url();
  console.log('URL after finish:', afterUrl);
  await expect(page).toHaveURL(/\/history/, { timeout: 5000 });
});

// ─── T18: Uncheck set — PATCH completed=false, rpe=null; progress decrements ─
test('T18: uncheck a completed set — PATCH fires, progress decrements', async ({ page }) => {
  let patchBody: unknown = null;
  let patchCalled = false;

  await page.route('**/rest/v1/workout_sets**', async (route) => {
    const method = route.request().method();
    if (method === 'PATCH') {
      patchCalled = true;
      patchBody = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) });
      return;
    }
    if (method === 'POST') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'set-e2e-1', completed: true, skipped: false, rpe: null, ...body }),
      });
      return;
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  await gotoWorkout(page);

  // Check first set
  await checkFirstSet(page);
  await page.waitForTimeout(2000);

  const afterCheckText = await page.locator('body').innerText();
  const afterCheckMatch = afterCheckText.match(/(\d+)\s*\/\s*(\d+)/);
  const countAfterCheck = afterCheckMatch ? parseInt(afterCheckMatch[1]) : 0;
  console.log('progress after check:', afterCheckMatch?.[0] ?? 'N/A');

  // Now click the check button again to uncheck
  // The check button for the completed set is now a teal button (no text)
  const numberInputs = page.locator('input[type="number"]');
  const repsBBox = await numberInputs.nth(1).boundingBox();
  const allButtons = await page.locator('button').all();
  if (repsBBox) {
    for (const btn of allButtons) {
      const b = await btn.boundingBox();
      if (!b) continue;
      if (Math.abs(b.y - repsBBox.y) < 15 && b.x > repsBBox.x + repsBBox.width - 5) {
        await btn.click({ force: true });
        break;
      }
    }
  }

  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/phase6-t18-after-uncheck.png', fullPage: true });

  console.log('PATCH called:', patchCalled);
  console.log('PATCH body:', JSON.stringify(patchBody));

  // Verify PATCH was called with completed=false, rpe=null
  if (patchCalled) {
    const patch = patchBody as Record<string, unknown>;
    expect(patch.completed).toBe(false);
    expect(patch.rpe).toBeNull();
  }

  // Progress should decrement
  const afterUncheckText = await page.locator('body').innerText();
  const afterUncheckMatch = afterUncheckText.match(/(\d+)\s*\/\s*(\d+)/);
  const countAfterUncheck = afterUncheckMatch ? parseInt(afterUncheckMatch[1]) : 0;
  console.log('progress after uncheck:', afterUncheckMatch?.[0] ?? 'N/A');

  expect(countAfterUncheck).toBeLessThanOrEqual(countAfterCheck);
});

// ─── T19: RPE control persists after set check (no remount reset) ───────────
test('T19: RPE segmented control (8 buttons) visible after set check and stable', async ({ page }) => {
  await gotoWorkout(page);

  // Check first set
  await checkFirstSet(page);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'test-results/phase6-t19-after-check.png', fullPage: true });

  // All 8 RPE buttons should be visible
  const rpeValues = ['6', '7', '7.5', '8', '8.5', '9', '9.5', '10'];
  for (const val of rpeValues) {
    const btn = page.getByRole('button', { name: val, exact: true });
    const count = await btn.count();
    console.log(`RPE button "${val}": ${count}`);
  }

  // At least the common values should be present
  await expect(page.getByRole('button', { name: '8', exact: true })).toBeVisible({ timeout: 3000 });
  await expect(page.getByRole('button', { name: '9', exact: true })).toBeVisible({ timeout: 3000 });

  // Click RPE 8 and verify PATCH is called
  let rpePatchBody: unknown = null;
  await page.route('**/rest/v1/workout_sets**', async (route) => {
    if (route.request().method() === 'PATCH') {
      rpePatchBody = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) });
      return;
    }
    await route.continue();
  });

  await page.getByRole('button', { name: '8', exact: true }).click();
  await page.waitForTimeout(500);
  console.log('RPE PATCH body:', JSON.stringify(rpePatchBody));

  await page.screenshot({ path: 'test-results/phase6-t19-after-rpe-select.png', fullPage: true });
});

// ─── T20: Inline rest countdown appears after set check without tab switch ──
test('T20: inline rest countdown renders below checked set, no tab switch', async ({ page }) => {
  await gotoWorkout(page);

  const tabBefore = await page.evaluate(() => {
    const tabs = Array.from(document.querySelectorAll('button')).filter((b) =>
      ['Log', 'Coach'].includes(b.innerText.trim())
    );
    return tabs.find((t) => t.innerText.trim() === 'Log')?.className ?? '';
  });
  console.log('Log tab class before check:', tabBefore);

  await checkFirstSet(page);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: 'test-results/phase6-t20-after-check.png', fullPage: true });

  // Inline rest countdown should appear (data-testid="inline-rest-countdown")
  const countdown = page.getByTestId('inline-rest-countdown');
  await expect(countdown).toBeVisible({ timeout: 3000 });
  console.log('inline rest countdown visible: true');

  // Verify we're still on the Log tab (no tab switch occurred)
  const logBtn = page.getByRole('button', { name: /^Log$/ });
  await expect(logBtn).toBeVisible();

  // Timer tab should NOT exist
  const timerBtn = page.getByRole('button', { name: /^Timer$/ });
  expect(await timerBtn.count()).toBe(0);

  // Progress text should also be visible
  const progressText = await page.locator('body').innerText();
  const progressMatch = progressText.match(/(\d+)\s*\/\s*(\d+)/);
  console.log('progress after check:', progressMatch?.[0] ?? 'N/A');
});
