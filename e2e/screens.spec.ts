import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';
import { FAMILY_FILE, type Family } from './family';

test('every screen is accessible and fits, in this browser', async ({ page, context }) => {
  test.setTimeout(90_000);
  const { screens, session } = JSON.parse(readFileSync(FAMILY_FILE, 'utf8')) as Family;
  await context.addCookies(session.cookies);
  const problems = watchForProblems(page);
  for (const screen of screens) {
    await test.step(screen.replace(/[\w-]{30,}/g, '…'), async () => {
      const response = await page.goto(screen);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(screen);
      await checkScreen(page);
    });
  }
  expect(problems).toEqual([]);
});
