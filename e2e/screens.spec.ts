import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';
import { FAMILY_FILE, type Family } from './family';

/** Signs in as Alex and visits every screen. */
async function visitEveryScreen(page: Page, context: BrowserContext, check: () => Promise<void>): Promise<void> {
  const { screens, session } = JSON.parse(readFileSync(FAMILY_FILE, 'utf8')) as Family;
  await context.addCookies(session.cookies);
  for (const screen of screens) {
    await test.step(screen.replace(/[\w-]{30,}/g, '…'), async () => {
      const response = await page.goto(screen);
      expect(response?.status()).toBe(200);
      await expect(page).toHaveURL(screen);
      await check();
    });
  }
}

test('every screen is accessible and fits, in this browser', async ({ page, context }) => {
  test.setTimeout(90_000);
  const problems = watchForProblems(page);
  await visitEveryScreen(page, context, () => checkScreen(page));
  expect(problems).toEqual([]);
});

/** Text or controls that stick out of the screen sideways. */
const findOverflow = () =>
  [...document.querySelectorAll('main *, nav *, header *')]
    .filter((element) => {
      const { left, right, width } = element.getBoundingClientRect();
      return width > 1 && (right > window.innerWidth + 1 || left < -1) && !element.closest('svg, [aria-hidden="true"], .sr-only');
    })
    .map((element) => element.outerHTML.slice(0, 160));

test('everything fits on narrow phones, sideways, and with text twice as large', async ({ page, context }) => {
  test.setTimeout(90_000);
  await visitEveryScreen(page, context, async () => {
    await page.setViewportSize({ width: 320, height: 640 });
    expect.soft(await page.evaluate(findOverflow), page.url()).toEqual([]);
    await page.setViewportSize({ width: 568, height: 320 });
    expect.soft(await page.evaluate(findOverflow), page.url()).toEqual([]);
    await page.setViewportSize({ width: 393, height: 852 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
    expect.soft(await page.evaluate(findOverflow), page.url()).toEqual([]);
  });
});

test('the keyboard reaches every control, and the bottom bar never hides it', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'Safari only tabs to links when a system setting is on');
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 393, height: 600 });
  await visitEveryScreen(page, context, async () => {
    const controls = await page
      .locator('a[href]:visible, button:enabled:visible, input:enabled:visible, select:enabled:visible')
      .evaluateAll((all) => all.filter((control) => !(control instanceof HTMLInputElement && control.type === 'radio')).length);
    const reached = new Set<string>();
    let first: string | undefined;
    let last: string | undefined;
    for (let presses = 0; presses < controls + 20; presses += 1) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const element = document.activeElement;
        if (!element || element === document.body) return null;
        const { left, top, width, height } = element.getBoundingClientRect();
        const atCenter = document.elementFromPoint(left + width / 2, top + height / 2);
        // A choice draws the outline around its whole card.
        const outlined = [element, element.closest('label')].some((each) => each && getComputedStyle(each).outlineStyle !== 'none');
        return {
          html: element.outerHTML.slice(0, 200) + [...document.querySelectorAll('*')].indexOf(element),
          hidden: !atCenter || !(element.contains(atCenter) || atCenter.closest('label')?.contains(element) || atCenter.contains(element)),
          outlined,
        };
      });
      if (!focus) continue;
      // The month, day and year of a date field are separate stops in the same control.
      if (focus.html === last) continue;
      if (focus.html === first) break;
      first ??= focus.html;
      last = focus.html;
      reached.add(focus.html);
      expect.soft(focus, `${page.url()} ${focus.html}`).toMatchObject({ hidden: false, outlined: true });
    }
    expect.soft(reached.size, `${page.url()} ${[...reached].join('\n')}`).toBeGreaterThanOrEqual(controls);
  });
});
