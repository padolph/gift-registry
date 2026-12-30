import { expect, test } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';
import { addDevice, createAdminLink } from './devices';

// The journeys share one admin, so they can't run at the same time.
test.describe.configure({ mode: 'serial' });

/** Text from inside the protected pages. Their fixed titles are not secret. */
const PROTECTED = /Coming up|Passkeys|>People<|Sam|Add and create a link|Wrapping paper|listOwnerIds/;

for (const address of ['/', '/account', '/admin', '/admin/people/new', '/admin/events/new']) {
  test(`${address} sends a stranger to sign in, without any content`, async ({ page, request }) => {
    const response = await request.get(address, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(await response.text()).not.toMatch(PROTECTED);
    await page.goto(address);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
}

test('the sign-in and broken-link screens are accessible', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto('/sign-in');
  await checkScreen(page);
  await page.goto('/invite#not-a-real-link');
  await expect(page.getByRole('heading', { name: 'This link doesn’t work' })).toBeVisible();
  await checkScreen(page);
  expect(problems).toEqual([]);
});

test('an admin joins, signs out, signs back in and manages passkeys', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium offers a pretend passkey device');
  test.setTimeout(60_000);
  const problems = watchForProblems(page);
  const phoneSize = { width: 393, height: 852 };
  const desktopSize = page.viewportSize() ?? { width: 1280, height: 720 };
  const link = createAdminLink('Sam');
  const firstDevice = await addDevice(page);

  await test.step('join with the link', async () => {
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Hi, Sam' })).toBeVisible();
    await expect(page).toHaveURL(/\/invite$/);
    await checkScreen(page);
    await page.reload();
    await page.getByRole('button', { name: 'Create my passkey' }).click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText('Add a second passkey.')).toBeVisible();
  });

  await test.step('see the account and events at both sizes', async () => {
    for (const size of [phoneSize, desktopSize]) {
      await page.setViewportSize(size);
      await page.goto('/account');
      await checkScreen(page);
      await page.getByRole('link', { name: 'Events' }).click();
      await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
      await checkScreen(page);
    }
  });

  await test.step('scripts cannot read the session', async () => {
    expect(await page.evaluate(() => document.cookie)).toBe('');
  });

  await test.step('sign out and back in', async () => {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto('/account');
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  });

  await test.step('add a second device, then remove the first', async () => {
    await firstDevice.putAway();
    await addDevice(page);
    await page.goto('/account');
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(2);
    await page.getByRole('button', { name: /^Remove/ }).first().click();
    await checkScreen(page);
    await page.getByRole('button', { name: 'Remove passkey' }).click();
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
  });

  await test.step('the used link is dead', async () => {
    await page.goto('/account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in$/);
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'This link doesn’t work' })).toBeVisible();
  });

  await test.step('a new link ends access right away', async () => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
    createAdminLink('Sam');
    await page.goto('/account');
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  expect(problems).toEqual([]);
});

test('an admin adds an event and a person, who joins and later loses access', async ({ page, browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium offers a pretend passkey device');
  test.setTimeout(60_000);
  const problems = watchForProblems(page);
  const desktopSize = page.viewportSize() ?? { width: 1280, height: 720 };
  const checkBothSizes = async () => {
    for (const size of [{ width: 393, height: 852 }, desktopSize]) {
      await page.setViewportSize(size);
      await checkScreen(page);
    }
  };
  // Unique, because a local test database can be used again.
  const suffix = Date.now().toString(36);
  const nora = `Nora ${suffix}`;
  const party = `Party ${suffix}`;

  await addDevice(page);
  await page.goto(createAdminLink('Sam'));
  await page.getByRole('button', { name: 'Create my passkey' }).click();
  await page.getByRole('link', { name: 'Admin' }).click();
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  await checkBothSizes();

  const link = await test.step('add a person and get their link', async () => {
    await page.getByRole('link', { name: 'Add a person' }).click();
    await expect(page.getByRole('heading', { name: 'Add a person' })).toBeVisible();
    await checkBothSizes();
    await page.getByLabel('Name').fill(nora);
    await page.getByRole('button', { name: 'Add and create a link' }).click();
    const field = page.getByLabel(`Link for ${nora}`);
    await expect(field).toHaveValue(/\/invite#[\w-]{43}$/);
    await checkBothSizes();
    const value = await field.inputValue();
    await page.getByRole('link', { name: 'Done' }).click();
    await expect(page.getByRole('link', { name: `${nora} Invited` })).toBeVisible();
    return value;
  });

  await test.step('add an event for only that person', async () => {
    await page.getByRole('link', { name: 'Add an event' }).click();
    await page.getByRole('button', { name: 'Add event' }).click();
    await expect(page.getByLabel('Name')).toHaveAccessibleDescription('Enter a name.');
    await page.getByLabel('Name').fill(party);
    await page.getByLabel('Date').fill('2028-07-04');
    await page.getByRole('radio', { name: 'Stripes' }).check();
    await page.getByRole('radio', { name: 'Only certain people' }).check();
    await page.getByRole('checkbox', { name: nora }).check();
    await checkBothSizes();
    await page.getByRole('button', { name: 'Add event' }).click();
    await expect(page.getByRole('link', { name: `${party} Tuesday, July 4, 2028` })).toBeVisible();
  });

  const theirs = await browser.newContext();
  const theirPage = await theirs.newPage();
  const theirProblems = watchForProblems(theirPage);
  await test.step('the person joins on their own device and is not an admin', async () => {
    await addDevice(theirPage);
    await theirPage.goto(link);
    await theirPage.getByRole('button', { name: 'Create my passkey' }).click();
    await theirPage.getByRole('link', { name: 'Events' }).click();
    await expect(theirPage.getByRole('heading', { name: party })).toBeVisible();
    await expect(theirPage.getByText(`Lists for ${nora}`)).toBeVisible();
    await expect(theirPage.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    expect(theirProblems).toEqual([]);

    for (const address of ['/admin', '/admin/people/new', '/admin/events/new']) {
      const response = await theirs.request.get(address);
      expect(response.status()).toBe(404);
      expect(await response.text()).not.toMatch(PROTECTED);
    }
  });

  await test.step('a replacement link signs them out', async () => {
    await page.getByRole('link', { name: nora }).click();
    await expect(page.getByRole('heading', { name: nora })).toBeVisible();
    await expect(page.getByText(`${nora} has joined.`)).toBeVisible();
    await checkBothSizes();
    await page.getByRole('button', { name: 'Create a new link' }).click();
    await page.getByRole('button', { name: 'Sign out and create link' }).click();
    await expect(page.getByLabel(`Link for ${nora}`)).toBeVisible();
    await theirPage.goto('/account');
    await expect(theirPage).toHaveURL(/\/sign-in$/);
  });

  await test.step('turning the account off kills that link too', async () => {
    const newLink = await page.getByLabel(`Link for ${nora}`).inputValue();
    await page.getByRole('button', { name: 'Turn account off' }).click();
    await page.getByRole('button', { name: `Turn off ${nora}’s account` }).click();
    await expect(page.getByRole('button', { name: 'Turn account on' })).toBeVisible();
    await theirPage.goto(newLink);
    await expect(theirPage.getByRole('heading', { name: 'This link doesn’t work' })).toBeVisible();
  });

  await test.step('archive the event', async () => {
    await page.goto('/admin');
    await page.getByRole('link', { name: party }).click();
    await page.getByRole('button', { name: 'Archive event' }).click();
    await expect(page.getByRole('link', { name: `${party} Tuesday, July 4, 2028 · Archived` })).toBeVisible();
    await page.getByRole('link', { name: party }).click();
    await expect(page.getByRole('button', { name: 'Reopen event' })).toBeVisible();
    await checkBothSizes();
  });

  await theirs.close();
  expect(problems).toEqual([]);
});
