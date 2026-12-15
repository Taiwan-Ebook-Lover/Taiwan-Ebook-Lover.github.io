import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'https://taiwan-ebook-lover.github.io';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: 4,
  // A retry would hide unstable tests, and this suite is the acceptance baseline.
  retries: 0,
  timeout: 45_000,
  // Failed requests are retried with a backoff of about 3 seconds before the site reports them.
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    locale: 'zh-TW',
    trace: 'retain-on-failure',
    // The site renders books only near the viewport, so the viewport fits the whole catalog.
    viewport: { width: 1280, height: 2000 },
  },
  projects: [
    { name: 'mock-api', testIgnore: 'real-api.spec.ts' },
    { name: 'real-api', testMatch: 'real-api.spec.ts' },
  ],
});
