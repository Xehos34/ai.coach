import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    screenshot: 'on',
    viewport: { width: 375, height: 812 },
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 5'] } }],
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || 'http://localhost:54321',
      VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || 'e2e-mock-anon-key',
      VITE_VALIDATE_TELEGRAM_URL: process.env.VITE_VALIDATE_TELEGRAM_URL || 'http://localhost:54321/functions/v1/validate-telegram',
    },
  },
});
