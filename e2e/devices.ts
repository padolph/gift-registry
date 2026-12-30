import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, type Browser, type Page } from '@playwright/test';

/** Runs the real command, inside the container when the app runs there. */
export function createAdminLink(name: string): string {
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
export async function addDevice(page: Page) {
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

/** Opens an invite link on a new device and creates a passkey there. */
export async function join(browser: Browser, link: string, viewport = { width: 393, height: 852 }, deviceScaleFactor = 1): Promise<Page> {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor })).newPage();
  await addDevice(page);
  await page.goto(link);
  await page.getByRole('button', { name: 'Create my passkey' }).click();
  await expect(page).toHaveURL(/\/account$/);
  return page;
}

/** Adds someone from an admin's page and returns their link. */
export async function addPerson(page: Page, name: string, { admin = false, partner = '' } = {}): Promise<string> {
  await page.goto('/admin/people/new');
  await page.getByLabel('Name').fill(name);
  if (admin) await page.getByRole('checkbox').check();
  if (partner) await page.getByLabel('Shares spending with').selectOption(partner);
  await page.getByRole('button', { name: 'Add and create a link' }).click();
  return page.getByLabel(`Link for ${name}`).inputValue();
}

export async function addEvent(page: Page, name: string, paper = 'Pine'): Promise<void> {
  await page.goto('/admin/events/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Date').fill('2028-12-25');
  await page.getByRole('radio', { name: paper }).check();
  await page.getByRole('button', { name: 'Add event' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
}

interface Gift {
  name: string;
  description?: string;
  price?: string;
  link?: string;
}

/** Adds a gift from the owner's list page. */
export async function addGift(page: Page, { name, description = `About the ${name}`, price = '', link = '' }: Gift): Promise<void> {
  await page.getByRole('button', { name: 'Add a gift' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Description').fill(description);
  await page.getByLabel('Price (optional)').fill(price);
  await page.getByLabel('Link (optional)').fill(link);
  await page.getByRole('button', { name: 'Add to list' }).click();
  await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible();
}

export async function openList(page: Page, event: string, list: string): Promise<void> {
  await page.goto('/');
  await page.getByRole('link', { name: event }).click();
  await page.getByRole('link', { name: list }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'list' })).toBeVisible();
}
