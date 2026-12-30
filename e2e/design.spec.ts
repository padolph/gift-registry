import { expect, test } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';

for (const screen of ['events', 'event', 'list', 'my-list', 'shopping', 'later']) {
  test(`${screen} is accessible and fits the screen`, async ({ page }) => {
    const problems = watchForProblems(page);
    await page.goto(`/design/${screen}`);
    await checkScreen(page);
    expect(problems).toEqual([]);
  });
}
