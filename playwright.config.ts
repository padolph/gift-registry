import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/** Set BASE_URL to test a running deployment instead of a local build. */
const externalUrl = process.env.BASE_URL;

const chrome = {
  ...devices['Desktop Chrome'],
  // Chrome refuses passkeys on a site whose certificate it doesn't trust.
  launchOptions: { args: externalUrl ? ['--ignore-certificate-errors'] : [] },
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: externalUrl ?? 'http://localhost:3100',
    // The Compose test uses a certificate from Caddy's own local authority.
    ignoreHTTPSErrors: !!externalUrl,
    trace: 'on-first-retry',
    actionTimeout: 10_000,
  },
  projects: [
    // Fills the app with an invented family for the other tests to look at.
    { name: 'setup', testMatch: 'family.setup.ts', use: chrome },
    {
      name: 'desktop',
      testIgnore: 'restore.spec.ts',
      dependencies: ['setup'],
      use: chrome,
    },
    { name: 'phone', testIgnore: 'restore.spec.ts', dependencies: ['setup'], use: { ...devices['iPhone 15'] } },
    // Restoring signs everyone out, so it has to wait for the other tests.
    { name: 'restore', testMatch: 'restore.spec.ts', dependencies: ['desktop', 'phone'], use: chrome },
  ],
  webServer: externalUrl
    ? undefined
    : {
        // The same standalone server that the Docker image runs.
        command: 'npm run start',
        env: {
          PORT: '3100',
          HOSTNAME: 'localhost',
          SITE_URL: 'http://localhost:3100',
          DATABASE_PATH: path.resolve('test-results/e2e.db'),
        },
        url: 'http://localhost:3100/api/health',
      },
});
