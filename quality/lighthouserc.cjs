const { chromium } = require('@playwright/test');

const origin = 'http://localhost:4181';

module.exports = {
  ci: {
    collect: {
      startServerCommand:
        'pnpm exec vite preview --config quality/vite.config.mts --port 4181 --strictPort',
      startServerReadyPattern: 'Local',
      url: [`${origin}/`, `${origin}/searches?q=${encodeURIComponent('小王子')}`],
      numberOfRuns: 5,
      // The same browser version in CI and on every machine.
      chromePath: chromium.executablePath(),
      settings: {
        onlyCategories: ['performance'],
        // Like in the E2E tests, other sites are never contacted: no traffic is added to the
        // site's analytics, and their speed does not change the result.
        chromeFlags:
          '--headless=new --no-sandbox --host-resolver-rules="MAP * ~NOTFOUND, EXCLUDE localhost"',
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: 'quality-results/lighthouse',
    },
  },
};
