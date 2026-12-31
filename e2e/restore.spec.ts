import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { checkScreen, watchForProblems } from './checkScreen';
import { addEvent, addGift, addPerson, createAdminLink, join, openList } from './devices';

test('an admin downloads a backup, restores it, and can undo that', async ({ browser }) => {
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const [nora, party, mistake] = [`Nora ${suffix}`, `Party ${suffix}`, `Mistake ${suffix}`];
  const passphrase = 'four quiet garden lamps';

  const sam = await join(browser, createAdminLink('Sam'));
  const problems = watchForProblems(sam);
  const noraPage = await join(browser, await addPerson(sam, nora));
  await addEvent(sam, party);
  await openList(noraPage, party, 'Your list');
  await addGift(noraPage, { name: 'Mug', price: '32' });
  await openList(sam, party, nora);
  await sam.getByRole('button', { name: 'Mark as bought: Mug' }).click();
  await expect(sam.getByText('You bought this')).toBeVisible();

  const file = await test.step('download', async () => {
    await sam.getByRole('link', { name: 'Admin' }).click();
    await sam.getByRole('link', { name: 'Back up or restore' }).click();
    await sam.getByLabel('Passphrase', { exact: true }).fill(passphrase);
    await sam.getByLabel('Passphrase again').fill(passphrase);
    const [download] = await Promise.all([
      sam.waitForEvent('download'),
      sam.getByRole('button', { name: 'Download backup' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^gift-registry-\d{4}-\d{2}-\d{2}\.backup$/);
    await expect(sam.getByText('Backup saved.')).toBeVisible();
    // The browser can be in a container, where its own copy is out of reach.
    const saved = test.info().outputPath('saved.backup');
    await download.saveAs(saved);
    expect(readFileSync(saved, 'latin1')).not.toMatch(/SQLite|Nora|Mug/);
    return saved;
  });

  await addEvent(sam, mistake);
  await sam.goto('/admin/backup');

  await test.step('a wrong passphrase changes nothing', async () => {
    await sam.getByLabel('Backup file').setInputFiles(file);
    await sam.getByLabel('Passphrase for this file').fill('wrong');
    await sam.getByRole('button', { name: 'Check this file' }).click();
    await expect(sam.getByText('That passphrase is wrong, or the file is damaged.')).toBeVisible();
    await checkScreen(sam);
  });

  const signInAgain = async () => {
    await expect(sam).toHaveURL(/\/sign-in$/);
    await sam.getByRole('button', { name: /Sign in/ }).click();
    await expect(sam.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  };

  await test.step('restore the file', async () => {
    await sam.getByLabel('Passphrase for this file').fill(passphrase);
    await sam.getByRole('button', { name: 'Check this file' }).click();
    await expect(sam.getByRole('heading', { name: 'Replace everything with this backup?' })).toBeFocused();
    await expect(sam.getByText('You don’t have a passkey in this backup.')).toHaveCount(0);
    await checkScreen(sam);
    await sam.getByRole('button', { name: 'Replace everything' }).click();
    await signInAgain();
    await expect(sam.getByRole('link', { name: party })).toBeVisible();
    await expect(sam.getByRole('link', { name: mistake })).toHaveCount(0);
    await openList(sam, party, nora);
    await expect(sam.getByText('You bought this')).toBeVisible();
    // Everyone else was signed out too.
    await noraPage.goto('/');
    await expect(noraPage).toHaveURL(/\/sign-in$/);
  });

  await test.step('undo it with the copy the server made first', async () => {
    await sam.goto('/admin/backup');
    const copy = sam.getByRole('listitem').filter({ hasText: 'Made before a restore' }).first();
    await copy.getByRole('button', { name: /^Restore the copy/ }).click();
    await sam.getByRole('button', { name: 'Replace everything' }).click();
    await signInAgain();
    await expect(sam.getByRole('link', { name: mistake })).toBeVisible();
  });

  await noraPage.context().close();
  await sam.context().close();
  expect(problems).toEqual([]);
});
