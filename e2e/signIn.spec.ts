import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';

/** Runs the real command, inside the container when the app runs there. */
function createAdminLink(name: string): string {
  const output = process.env.BASE_URL
    ? execFileSync('docker', ['compose', 'exec', '-T', 'app', 'node', 'admin-link.mjs', name], { encoding: 'utf8' })
    : execFileSync(process.execPath, ['.next/standalone/admin-link.mjs', name], {
        encoding: 'utf8',
        env: { ...process.env, DATABASE_PATH: path.resolve('test-results/e2e.db'), SITE_URL: 'http://localhost:3100' },
      });
  const link = /https?:\S+/.exec(output)?.[0];
  if (!link) throw new Error('The command printed no link');
  return link;
}

/** Gives the browser a pretend device with Face ID. */
async function addDevice(page: Page) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('WebAuthn.enable');
  const { authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { putAway: () => devtools.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId }) };
}

for (const address of ['/', '/account']) {
  test(`${address} sends a stranger to sign in, without any content`, async ({ page, request }) => {
    const response = await request.get(address, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(await response.text()).not.toMatch(/Coming up|Passkeys/);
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
