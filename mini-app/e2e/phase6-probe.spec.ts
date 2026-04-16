import { test, expect } from '@playwright/test';
import { installMocks } from './fixtures/mocks';

test.beforeEach(async ({ page }) => {
  await installMocks(page);
});

test('phase6: probe active workout v2 page state', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Start Workout/)).toBeVisible({ timeout: 15_000 });
  await page.getByText(/Start Workout/).click();

  await page.waitForURL(/\/(workout|session)\//, { timeout: 10_000 });
  await page.waitForTimeout(1500);

  await page.screenshot({ path: 'test-results/phase6-01-initial.png', fullPage: true });

  const text = await page.locator('body').innerText();
  const html = await page.content();

  // Timer tab removed (Gap 3c/4) — only Log + Coach remain
  const tabs = {
    log: await page.getByRole('button', { name: /^Log$/ }).count(),
    timer: await page.getByRole('button', { name: /^Timer$/ }).count(), // expected: 0
    coach: await page.getByRole('button', { name: /^Coach$/ }).count(),
  };

  const setRowInputs = await page.locator('input[type="number"]').count();
  const placeholders = await page.locator('input[type="number"]').evaluateAll(
    (nodes) => nodes.map((n) => (n as HTMLInputElement).placeholder)
  );
  const checkButtons = await page.locator('button').filter({ hasText: '' }).count();

  const clockIcons = await page.locator('svg.lucide-clock, [data-lucide="clock"]').count();
  const infoIcons = await page.locator('svg.lucide-info, [data-lucide="info"]').count();

  const exerciseName = await page.getByText('Barbell Bench Press').count();

  console.log('=== PHASE 6 PROBE ===');
  console.log(JSON.stringify({
    tabsPresent: tabs,
    setRowNumberInputs: setRowInputs,
    placeholders,
    clockIcons,
    infoIcons,
    exerciseNameVisible: exerciseName > 0,
    bodyText: text.slice(0, 2000),
  }, null, 2));

  const checkBtn = page.locator('button').filter({
    has: page.locator('svg'),
  }).filter({ hasNotText: /Log|Timer|Coach|Finish|Start/ });
  const checkCount = await checkBtn.count();
  console.log(`checkButtons found: ${checkCount}`);

  const firstCheckLike = page.locator('[aria-label*="Check"], [aria-label*="check"], [aria-label*="Complete"]');
  console.log(`labeled check buttons: ${await firstCheckLike.count()}`);

  // Log + Coach = 2 tabs; Timer was removed (Gap 3c/4)
  expect(tabs.log + tabs.coach).toBeGreaterThanOrEqual(2);
  expect(tabs.timer).toBe(0); // Timer tab must be gone
});

test('phase6: click first set check button, observe state change', async ({ page }) => {
  await page.goto('/');
  await page.getByText(/Start Workout/).click();
  await page.waitForURL(/\/(workout|session)\//, { timeout: 10_000 });
  await page.waitForTimeout(1500);

  await page.screenshot({ path: 'test-results/phase6-02-before-check.png', fullPage: true });

  const beforeText = await page.locator('body').innerText();

  // Fallback: click the right-most small button near "8" reps input
  const numberInputs = page.locator('input[type="number"]');
  const inputCount = await numberInputs.count();
  console.log(`number inputs: ${inputCount}`);

  if (inputCount >= 2) {
    await numberInputs.nth(0).fill('100');
    await numberInputs.nth(1).fill('8');
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/phase6-03-filled.png', fullPage: true });

    // Find all buttons, filter out known non-check ones by text
    const allButtons = await page.locator('button').all();
    console.log(`total buttons on page: ${allButtons.length}`);

    for (let i = 0; i < allButtons.length; i++) {
      const t = (await allButtons[i].innerText()).trim();
      const aria = await allButtons[i].getAttribute('aria-label');
      const bbox = await allButtons[i].boundingBox();
      console.log(`btn[${i}]: text="${t}" aria="${aria}" bbox=${JSON.stringify(bbox)}`);
    }

    // Click the button near reps input by position: the check button is to the right of reps
    const repsBBox = await numberInputs.nth(1).boundingBox();
    console.log('reps bbox:', repsBBox);

    if (repsBBox) {
      for (let i = 0; i < allButtons.length; i++) {
        const b = await allButtons[i].boundingBox();
        if (!b) continue;
        if (Math.abs(b.y - repsBBox.y) < 15 && b.x > repsBBox.x + repsBBox.width - 5) {
          const t = (await allButtons[i].innerText()).trim();
          console.log(`Clicking btn[${i}] (text="${t}") at bbox=${JSON.stringify(b)}`);
          await allButtons[i].click({ force: true });
          break;
        }
      }
      await page.waitForTimeout(3000);
      await page.screenshot({ path: 'test-results/phase6-04-after-check.png', fullPage: true });

      // Check for RPE segment
      const rpeButtons = await page.locator('button').filter({ hasText: /^(6|7|7\.5|8|8\.5|9|9\.5|10)$/ }).count();
      console.log(`RPE-value buttons visible: ${rpeButtons}`);

      // Check if showRpe div rendered
      const rpeContainer = await page.locator('text=/RPE/i').count();
      console.log(`RPE text instances: ${rpeContainer}`);

      // Check Timer tab is now active (auto-switched)
      const timerTabActive = await page.evaluate(() => {
        const tabs = Array.from(document.querySelectorAll('button')).filter((b) =>
          ['Log', 'Timer', 'Coach'].includes(b.innerText.trim())
        );
        return tabs.map((t) => ({ text: t.innerText, classes: t.className }));
      });
      console.log('Tabs state:', JSON.stringify(timerTabActive, null, 2));

      // Dump the set-row area specifically
      const setRowArea = await page.locator('text=/Barbell Bench Press/').locator('..').locator('..').innerText().catch(() => 'N/A');
      console.log('Exercise card area innerText:\n', setRowArea);
    }
  }

  const afterText = await page.locator('body').innerText();
  console.log('=== AFTER CHECK ===');
  console.log('RPE segment visible (6,7,7.5,8):',
    afterText.includes('6') && afterText.includes('7.5') && afterText.includes('8.5'));
  console.log('Rate of Perceived Exertion tooltip text present:',
    afterText.includes('Rate of Perceived Exertion'));
  console.log('Current URL:', page.url());

  const body = afterText.slice(0, 3000);
  console.log('body after check:\n', body);
});
