import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const screens = ['sign-in', 'events', 'event', 'list', 'my-list', 'shopping', 'later'];

for (const screen of screens) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`${screen} is accessible and fits the screen in ${colorScheme} mode`, async ({ page }) => {
      const problems: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(message.text());
      });
      await page.emulateMedia({ colorScheme });
      await page.goto(`/design/${screen}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html).join(' ')}`)).toEqual([]);
      expect(problems).toEqual([]);
    });
  }
}
