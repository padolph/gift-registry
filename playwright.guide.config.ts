import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/** Takes the pictures for the user guide in README.md. Run it with `npm run screenshots`. */
export default defineConfig({
  ...base,
  testMatch: 'guide.screenshots.ts',
  projects: [
    { name: 'guide', use: { ...devices['Desktop Chrome'], viewport: { width: 393, height: 852 }, deviceScaleFactor: 2 } },
  ],
});
