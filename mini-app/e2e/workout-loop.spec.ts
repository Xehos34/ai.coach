import { test, expect } from '@playwright/test';
import { installMocks } from './fixtures/mocks';

test.beforeEach(async ({ page }) => {
  await installMocks(page);
});

test('full workout loop: dashboard -> log set -> finish -> history', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/START/)).toBeVisible({ timeout: 15_000 });
  await page.getByText(/START/).click();

  // ActiveWorkout: exercise card visible
  await expect(page.getByText('Barbell Bench Press')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText(/Exercise 1 \/ 1/)).toBeVisible();

  // Log a set: tick check, then pick effort
  await page.locator('button.w-7.h-7').first().click();
  await page.getByRole('button', { name: 'Hard — RPE 8' }).click();

  // Rest sheet appears
  await expect(page.getByRole('heading', { name: 'Rest' })).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText(/remaining/)).toBeVisible();

  // Dismiss rest sheet so Finish button is clickable
  await page.getByRole('button', { name: /Skip rest/ }).click();

  // Finish workout
  await page.getByRole('button', { name: /Finish workout/i }).click();
  await expect(page.getByText('Finish workout?')).toBeVisible();
  await page.getByRole('button', { name: /^Finish$/ }).click();

  // Redirected to history
  await expect(page).toHaveURL(/\/history/, { timeout: 5_000 });
  await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
});

test('ActiveWorkout renders exercise card and controls', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/START/)).toBeVisible({ timeout: 15_000 });
  await page.getByText(/START/).click();

  await expect(page.getByText('Barbell Bench Press')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByText(/Exercise 1 \/ 1/)).toBeVisible();
  // Weight stepper and Finish button are present; RPE picker appears after check
  await expect(page.getByRole('button', { name: /Finish workout/i })).toBeVisible();
});

test('dashboard shows greeting and today card', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Hi Pablo/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Push')).toBeVisible();
  await expect(page.getByText(/1 exercises/)).toBeVisible();
});
