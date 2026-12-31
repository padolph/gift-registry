import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { addEvent, addGift, addPerson, createAdminLink, join, openList } from './devices';
import { FAMILY_FILE, type Family } from './family';

/** Uses the app to add a family, so screens.spec.ts has something to show in every browser. */
test('add a family', async ({ browser }) => {
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const [alex, robin, nora, party] = [`Alex ${suffix}`, `Robin ${suffix}`, `Nora ${suffix}`, `Winter holiday ${suffix}`];

  const samPage = await join(browser, createAdminLink('Sam'));
  // Alex is a second admin, because the other tests sign Sam out.
  const alexPage = await join(browser, await addPerson(samPage, alex, { admin: true }));
  // Alex and Robin share their spending, so the screens show both people's purchases.
  const robinPage = await join(browser, await addPerson(samPage, robin, { partner: alex }));
  const noraPage = await join(browser, await addPerson(samPage, nora));
  await addEvent(samPage, party);

  await openList(noraPage, party, 'Your list');
  await addGift(noraPage, { name: 'Stoneware mug', price: '32', link: `https://shop.example/mug?${'from=search&'.repeat(40)}` });
  await addGift(noraPage, { name: 'Field guide to western birds', price: '24.50' });
  await addGift(noraPage, { name: 'Wool hiking socks' });
  await openList(alexPage, party, 'Your list');
  await addGift(alexPage, { name: 'Headlamp', price: '45' });

  await openList(robinPage, party, nora);
  await robinPage.getByRole('button', { name: 'Mark as bought: Wool hiking socks' }).click();
  await expect(robinPage.getByText('You bought this')).toBeVisible();
  await openList(alexPage, party, nora);
  const noraList = new URL(alexPage.url()).pathname;
  await alexPage.getByRole('button', { name: 'Mark as bought: Stoneware mug' }).click();
  await alexPage.getByLabel('Price you paid').fill('28.75');
  await alexPage.getByRole('button', { name: 'Save price' }).click();
  await expect(alexPage.getByText('You paid $28.75')).toBeVisible();
  await expect(alexPage.getByText(`${robin} bought this`)).toBeVisible();

  // Both partners give cash, and the note is long, so the other tests see the fullest screens.
  for (const [page, amount, note] of [[alexPage, '60', 'A salon day\nand a car wash'], [robinPage, '25.50', 'Lunch out']] as const) {
    await openList(page, party, nora);
    await page.getByRole('button', { name: 'Add a cash gift' }).click();
    await page.getByLabel('Amount').fill(amount);
    await page.getByLabel('What it’s for (optional)').fill(note);
    await page.getByRole('button', { name: 'Save cash gift' }).click();
    await expect(page.getByRole('button', { name: 'Remove cash gift' })).toBeVisible();
  }

  await openList(alexPage, party, 'Your list');
  const alexList = new URL(alexPage.url()).pathname;
  const family: Family = {
    screens: [
      '/',
      noraList.replace(/\/lists\/.*/, ''),
      noraList,
      alexList,
      alexList.replace(/\/lists\/.*/, '/import'),
      '/shopping',
      '/account',
      '/admin',
      '/admin/people/new',
      '/admin/events/new',
      '/admin/backup',
      noraList.replace(/^\/events\/([^/]+)\/.*/, '/admin/events/$1'),
      noraList.replace(/.*\/lists\//, '/admin/people/'),
    ],
    session: await alexPage.context().storageState(),
  };
  mkdirSync(path.dirname(FAMILY_FILE), { recursive: true });
  writeFileSync(FAMILY_FILE, JSON.stringify(family));
});
