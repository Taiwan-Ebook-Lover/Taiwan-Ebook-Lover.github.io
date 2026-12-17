import { defineConfig } from '@playwright/test';
import baseConfig from '../playwright.config';

const baseURL = 'http://localhost:4180';

/** The E2E config plus a preview server, so that `pnpm quality` needs no other setup. */
export default defineConfig(baseConfig, {
  testDir: '../e2e',
  outputDir: '../test-results',
  use: { baseURL },
  webServer: {
    command: 'pnpm preview --port 4180 --strictPort',
    cwd: '..',
    url: baseURL,
  },
});
