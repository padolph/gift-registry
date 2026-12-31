import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page, type Request } from '@playwright/test';
import { version } from '../package.json';
import { checkScreen, watchForProblems } from './checkScreen';
import { addDevice, addEvent, addGift, addPerson, createAdminLink, join, openList } from './devices';

// The journeys share one admin, so they can't run at the same time.
test.describe.configure({ mode: 'serial' });

/** Text from inside the protected pages. Their fixed titles are not secret. */
const PROTECTED = /Coming up|Passkeys|>People<|Sam|Add and create a link|Wrapping paper|listOwnerIds|Download a backup|Only you can see/;

for (const address of ['/', '/account', '/admin', '/admin/people/new', '/admin/events/new', '/admin/backup', '/events/x', '/events/x/lists/y', '/events/x/import', '/shopping']) {
  test(`${address} sends a stranger to sign in, without any content`, async ({ page, request }) => {
    const response = await request.get(address, { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(await response.text()).not.toMatch(PROTECTED);
    await page.goto(address);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
}

/** $27.31 as text or in cents. The digits can also turn up inside a random ID, which gives nothing away. */
const PRICE_PAID = /27\.31|(?<![\w-])2731(?![\w-])/;

/** Everything the server sends someone, without the parts that differ on every request. */
async function everythingSentTo(person: Page, addresses: string[]): Promise<string[]> {
  const pages: string[] = [];
  for (const address of addresses) {
    for (const headers of [{}, { RSC: '1' }] as Record<string, string>[]) {
      const html = await (await person.request.get(address, { headers })).text();
      // Next.js gives each response a random security nonce and a random 21-letter ID.
      pages.push(
        html.replace(/nonce(=\\?"|\\?":\\?")[^"\\]+/g, 'nonce').replace(/(?<=")[\w-]{21}[vm](?=\\?")/g, 'random'),
      );
    }
  }
  return pages;
}

test('the sign-in and broken-link screens are accessible', async ({ page }) => {
  const problems = watchForProblems(page);
  await page.goto('/sign-in');
  expect(await page.content()).not.toContain(version);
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
    await expect(theirPage.getByText(`List for ${nora}`)).toBeVisible();
    await expect(theirPage.getByRole('link', { name: 'Admin' })).toHaveCount(0);
    expect(theirProblems).toEqual([]);

    for (const address of ['/admin', '/admin/people/new', '/admin/events/new', '/admin/backup', '/events/x', '/events/x/lists/y']) {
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

  await test.step('delete an archived event and an active one', async () => {
    const archivedAddress = page.url().replace('/admin', '');
    await page.getByRole('button', { name: 'Delete event' }).click();
    await checkBothSizes();
    await page.getByRole('button', { name: `Delete ${party}` }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Admin' })).toBeVisible();
    await expect(page.getByRole('link', { name: party })).toHaveCount(0);
    expect((await page.request.get(archivedAddress)).status()).toBe(404);

    const mistake = `Mistake ${suffix}`;
    await addEvent(page, mistake);
    await page.getByRole('link', { name: mistake }).click();
    await page.getByRole('button', { name: 'Delete event' }).click();
    await page.getByRole('button', { name: `Delete ${mistake}` }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Admin' })).toBeVisible();
    await expect(page.getByRole('link', { name: mistake })).toHaveCount(0);
    await page.getByRole('link', { name: 'Events' }).click();
    await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
    await expect(page.getByText(mistake)).toHaveCount(0);
  });

  await theirs.close();
  expect(problems).toEqual([]);
});

test('someone keeps a list, and the family sees it', async ({ page, browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium offers a pretend passkey device');
  test.setTimeout(60_000);
  const problems = watchForProblems(page);
  const suffix = Date.now().toString(36);
  const nora = `Nora ${suffix}`;
  const party = `Holiday ${suffix}`;

  await addDevice(page);
  await page.goto(createAdminLink('Sam'));
  await page.getByRole('button', { name: 'Create my passkey' }).click();
  await expect(page).toHaveURL(/\/account$/);
  const link = await addPerson(page, nora);
  await addEvent(page, party);

  const noraPage = await join(browser, link);
  const noraProblems = watchForProblems(noraPage);
  await noraPage.getByRole('link', { name: 'Events' }).click();
  await noraPage.getByRole('link', { name: party }).click();
  await expect(noraPage.getByRole('heading', { name: party })).toBeVisible();
  await checkScreen(noraPage);
  await noraPage.getByRole('link', { name: 'Your list' }).click();
  await expect(noraPage.getByText('Your list is empty.')).toBeVisible();

  const gifts = noraPage.getByRole('heading', { level: 3 });
  await test.step('add, reorder, change and remove gifts', async () => {
    for (const gift of [{ name: 'Mug', price: '32' }, { name: 'Bird guide' }, { name: 'Socks', price: '18.50' }]) {
      await addGift(noraPage, gift);
    }
    // Two quick moves, so the second starts before the first is saved.
    await noraPage.getByRole('button', { name: 'Move Socks up' }).click();
    await noraPage.getByRole('button', { name: 'Move Socks up' }).click();
    await expect(gifts).toHaveText(['Socks', 'Mug', 'Bird guide']);
    await noraPage.waitForLoadState('networkidle');
    await noraPage.reload();
    await expect(gifts).toHaveText(['Socks', 'Mug', 'Bird guide']);

    await noraPage.getByRole('button', { name: 'Edit Mug' }).click();
    await checkScreen(noraPage);
    await noraPage.getByLabel('Name').fill('Tall mug');
    await noraPage.getByLabel('Link (optional)').fill('https://shop.example/mug');
    await noraPage.getByRole('button', { name: 'Save changes' }).click();
    await expect(noraPage.getByRole('button', { name: 'Edit Tall mug' })).toBeFocused();
    await noraPage.getByRole('button', { name: 'Edit Bird guide' }).click();
    await noraPage.getByRole('button', { name: 'Remove from list' }).click();
    await expect(gifts).toHaveText(['Socks', 'Tall mug']);
    await checkScreen(noraPage);
  });

  await test.step('a copied request does nothing for anyone else, or from another site', async () => {
    const isChange = (request: Request) => request.method() === 'POST' && 'next-action' in request.headers();
    const sent = noraPage.waitForRequest(isChange);
    await noraPage.getByRole('button', { name: 'Edit Socks' }).click();
    await noraPage.getByLabel('Description').fill('Warm ones');
    await noraPage.getByRole('button', { name: 'Save changes' }).click();
    const original = await sent;
    await expect(noraPage.getByText('Warm ones')).toBeVisible();

    const replay = (context: BrowserContext, origin = new URL(original.url()).origin) =>
      context.request.post(original.url(), {
        headers: {
          'next-action': original.headers()['next-action'] ?? '',
          'content-type': original.headers()['content-type'] ?? '',
          accept: 'text/x-component',
          origin,
        },
        data: (original.postData() ?? '').replace('Warm ones', 'Forged'),
        maxRedirects: 0,
      });
    const stranger = await browser.newContext();
    expect(await (await replay(page.context())).text()).toContain('"success":false');
    const refused = await replay(stranger);
    // Next.js puts the redirect in a header, because a script made the request.
    expect(refused.headers()['x-action-redirect']).toMatch(/^\/sign-in/);
    expect(await refused.text()).not.toContain('success');
    expect((await replay(noraPage.context(), 'https://evil.example')).status()).toBe(500);
    await noraPage.reload();
    await expect(noraPage.getByText('Warm ones')).toBeVisible();
    await expect(noraPage.getByText('Forged')).toHaveCount(0);

    // The same request does work for Nora, so the refusals above mean something.
    expect(await (await replay(noraPage.context())).text()).toContain('"success":true');
    await noraPage.reload();
    await expect(noraPage.getByText('Forged')).toBeVisible();
    await stranger.close();
  });

  await test.step('someone else sees the list but can’t change it', async () => {
    await page.goto('/');
    await page.getByRole('link', { name: party }).click();
    await expect(page.getByRole('link', { name: `${nora} 2 gifts, none bought` })).toBeVisible();
    await page.getByRole('link', { name: nora }).click();
    await expect(page.getByRole('heading', { name: `${nora}’s list` })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3 })).toHaveText(['Socks', 'Tall mug']);
    await expect(page.getByRole('button', { name: /Edit|Move|Add a gift/ })).toHaveCount(0);
    await checkScreen(page);
  });

  await test.step('export the list, and import it again with something new', async () => {
    await noraPage.getByRole('link', { name: 'Import or export' }).click();
    await expect(noraPage.getByRole('heading', { level: 1, name: 'Import or export' })).toBeVisible();
    await checkScreen(noraPage);
    await noraPage.getByText('If links go missing').click();
    await expect(noraPage.getByText('Markdown (.md)')).toBeVisible();
    await checkScreen(noraPage);
    const download = noraPage.waitForEvent('download');
    await noraPage.getByRole('button', { name: 'Download list' }).click();
    const file = test.info().outputPath('list.json');
    await (await download).saveAs(file);
    const list = JSON.parse(readFileSync(file, 'utf8')) as { gifts: object[] };
    expect(list.gifts).toMatchObject([{ name: 'Socks', price: 18.5 }, { name: 'Tall mug', link: 'https://shop.example/mug' }]);

    list.gifts.push(
      { name: 'Big mug', link: 'https://shop.example/mug?size=2', description: 'Holds more' },
      { name: 'Garden trowel', price: '$12', comment: `Or this: https://shop.example/${'long'.repeat(60)}` },
    );
    await noraPage.getByLabel('Or choose a file').setInputFiles({
      name: 'list.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(list)),
    });
    await expect(noraPage.getByRole('heading', { name: 'Review 4 gifts' })).toBeFocused();
    for (const [name, checked] of [['Socks', false], ['Tall mug', false], ['Big mug', false], ['Garden trowel', true]] as const) {
      await expect(noraPage.getByRole('checkbox', { name })).toBeChecked({ checked });
    }
    await checkScreen(noraPage);
    await noraPage.getByRole('checkbox', { name: 'Big mug' }).check();
    await noraPage.getByRole('button', { name: 'Add 2 gifts' }).click();
    await expect(noraPage.getByRole('heading', { name: '2 gifts added' })).toBeFocused();
    await checkScreen(noraPage);
    await noraPage.getByRole('link', { name: 'See your list' }).click();
    await expect(gifts).toHaveText(['Socks', 'Tall mug', 'Big mug', 'Garden trowel']);
    await noraPage.getByRole('button', { name: 'Edit Garden trowel' }).click();
    await expect(noraPage.getByLabel('Price (optional)')).toHaveValue('12.00');
  });

  await test.step('an archived list can only be exported', async () => {
    await page.goto('/admin');
    await page.getByRole('link', { name: party }).click();
    await page.getByRole('button', { name: 'Archive event' }).click();
    await expect(page.getByRole('link', { name: party })).toContainText('Archived');
    await noraPage.reload();
    await expect(noraPage.getByRole('button', { name: 'Add a gift' })).toHaveCount(0);
    await noraPage.getByRole('link', { name: 'Export your list' }).click();
    await expect(noraPage.getByRole('button', { name: 'Download list' })).toBeVisible();
    await expect(noraPage.getByRole('heading', { name: 'Import gifts' })).toHaveCount(0);
    await checkScreen(noraPage);
  });

  await noraPage.context().close();
  expect([...problems, ...noraProblems]).toEqual([]);
});

test('two people tap at once, one gets the gift, and its owner never finds out', async ({ page, browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium offers a pretend passkey device');
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const [nora, theo, june] = [`Nora ${suffix}`, `Theo ${suffix}`, `June ${suffix}`];
  const party = `Party ${suffix}`;

  await addDevice(page);
  await page.goto(createAdminLink('Sam'));
  await page.getByRole('button', { name: 'Create my passkey' }).click();
  await expect(page).toHaveURL(/\/account$/);
  const links: string[] = [];
  for (const name of [nora, theo, june]) links.push(await addPerson(page, name));
  await addEvent(page, party);
  const [noraPage, theoPage, junePage] = await Promise.all(links.map((link) => join(browser, link)));
  if (!noraPage || !theoPage || !junePage) throw new Error('Someone did not join');
  const problems = [noraPage, theoPage, junePage].map(watchForProblems);

  await openList(noraPage, party, 'Your list');
  for (const name of ['Mug', 'Socks']) await addGift(noraPage, { name, price: '30' });

  const listAddress = noraPage.url();
  const eventAddress = listAddress.replace(/\/lists\/.*/, '');
  const everythingNoraGets = () => everythingSentTo(noraPage, [listAddress, `${eventAddress}/import`, '/', '/shopping', '/account']);
  const before = await everythingNoraGets();
  expect(before[0]).toContain('About the Mug');

  await openList(theoPage, party, nora);
  await openList(junePage, party, nora);
  const buyMug = { name: 'Mark as bought: Mug' };
  await Promise.all([theoPage, junePage].map((buyer) => buyer.getByRole('button', buyMug).click()));
  const refusal = 'Someone else already bought this one.';
  await expect(async () => {
    const won = await Promise.all([theoPage, junePage].map((buyer) => buyer.getByText('You bought this').count()));
    const lost = await Promise.all([theoPage, junePage].map((buyer) => buyer.getByText(refusal).count()));
    expect(won.toSorted()).toEqual([0, 1]);
    expect(lost).toEqual(won.map((count) => 1 - count));
  }).toPass();
  const theoWon = (await theoPage.getByText('You bought this').count()) === 1;
  const [buyer, other] = theoWon ? [theoPage, junePage] : [junePage, theoPage];
  await checkScreen(other);

  await test.step('the buyer keeps track of the price, and nobody else sees it', async () => {
    await buyer.getByLabel('Price you paid').fill('27.31');
    await buyer.getByRole('button', { name: 'Save price' }).click();
    await expect(buyer.getByRole('status', { name: `Your spending on ${nora}` })).toContainText('$27.31');
    await expect(buyer.getByText('You paid $27.31')).toBeVisible();
    await checkScreen(buyer);
    await buyer.getByRole('button', { name: 'Edit price for Mug' }).click();
    await expect(buyer.getByLabel('Price you paid')).toHaveValue('27.31');
    await checkScreen(buyer);
    await buyer.getByRole('button', { name: 'Cancel' }).click();
    await buyer.getByRole('link', { name: 'Shopping' }).click();
    await expect(buyer.getByRole('listitem').filter({ hasText: 'Mug' }).last()).toContainText('$27.31');
    await checkScreen(buyer);
    for (const address of [listAddress, eventAddress, '/shopping']) {
      expect(await (await other.request.get(address)).text()).not.toMatch(PRICE_PAID);
    }
    const listForOther = await (await other.request.get(listAddress)).text();
    expect(listForOther).toContain('bought-by-someone-else');
    expect(listForOther).not.toContain(theoWon ? theo : june);
  });

  await test.step('Nora is sent exactly the same pages as before', async () => {
    expect(await everythingNoraGets()).toEqual(before);
    const event = await (await noraPage.request.get(eventAddress)).text();
    expect(event).not.toMatch(PRICE_PAID);
    expect(event).not.toContain('1 bought');
  });

  await test.step('the buyer hears about a change, and can undo', async () => {
    await noraPage.getByRole('button', { name: 'Edit Mug' }).click();
    await noraPage.getByLabel('Name').fill('Vase');
    await noraPage.getByRole('button', { name: 'Save changes' }).click();
    await expect(noraPage.getByRole('heading', { name: 'Vase' })).toBeVisible();
    await buyer.goto(listAddress);
    await expect(buyer.getByText(`${nora} changed this after you bought it.`)).toBeVisible();
    await buyer.getByRole('button', { name: 'Undo buying Vase' }).click();
    await expect(buyer.getByRole('button', { name: 'Mark as bought: Vase' })).toBeVisible();
    await other.goto(listAddress);
    await expect(other.getByRole('button', { name: 'Mark as bought: Vase' })).toBeVisible();
  });

  await Promise.all([noraPage, theoPage, junePage].map((person) => person.context().close()));
  expect(problems.flat()).toEqual([]);
});

test('a couple sees one total, but never what they bought each other', async ({ browser, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium offers a pretend passkey device');
  test.setTimeout(60_000);
  const suffix = Date.now().toString(36);
  const [nora, theo, june, party] = [`Nora ${suffix}`, `Theo ${suffix}`, `June ${suffix}`, `Party ${suffix}`];

  const sam = await join(browser, createAdminLink('Sam'));
  const [noraPage, theoPage, junePage] = [
    await join(browser, await addPerson(sam, nora)),
    await join(browser, await addPerson(sam, theo)),
    await join(browser, await addPerson(sam, june, { partner: theo })),
  ];
  const problems = [sam, noraPage, theoPage, junePage].map(watchForProblems);
  await addEvent(sam, party);
  await openList(noraPage, party, 'Your list');
  for (const name of ['Mug', 'Socks']) await addGift(noraPage, { name });
  const noraList = noraPage.url();
  await openList(theoPage, party, 'Your list');
  await addGift(theoPage, { name: 'Drill' });
  const theoList = theoPage.url();

  const buy = async (buyer: Page, list: string, gift: string, price: string) => {
    await buyer.goto(list);
    await buyer.getByRole('button', { name: `Mark as bought: ${gift}` }).click();
    await buyer.getByLabel('Price you paid').fill(price);
    await buyer.getByRole('button', { name: 'Save price' }).click();
    await expect(buyer.getByText(`You paid $${price}`)).toBeVisible();
  };

  await test.step('both see the same total for Nora', async () => {
    await buy(theoPage, noraList, 'Mug', '20');
    await buy(junePage, noraList, 'Socks', '7.31');
    for (const [page, partner] of [[theoPage, june], [junePage, theo]] as const) {
      await page.goto(noraList);
      await expect(page.getByRole('status', { name: `Spending on ${nora} by you and ${partner}` })).toContainText('$27.31');
      await page.goto('/shopping');
      await expect(page.getByRole('region', { name: party }).getByText('$27.31')).toHaveCount(2);
      await expect(page.getByText(`Bought by ${partner}`)).toHaveCount(1);
      await checkScreen(page);
      await page.goto('/account');
      await expect(page.getByText(`You share spending with ${partner}.`)).toBeVisible();
    }
  });

  await test.step('Theo is sent exactly the same pages after June buys something for him', async () => {
    const addresses = [theoList, noraList, '/', '/shopping', '/account'];
    const before = await everythingSentTo(theoPage, addresses);
    await buy(junePage, theoList, 'Drill', '41.17');
    expect(await everythingSentTo(theoPage, addresses)).toEqual(before);
    await expect(junePage.getByRole('status', { name: `Your spending on ${theo}` })).toContainText('$41.17');
  });

  await test.step('cash counts for both, and the person it’s for is sent exactly the same pages', async () => {
    const noraAddresses = [noraList, '/', noraList.replace(/\/lists\/.*/, ''), '/shopping', '/account'];
    const theoAddresses = [theoList, noraList, '/', '/shopping', '/account'];
    const samAddresses = [noraList, theoList, noraList.replace(/\/lists\/.*/, ''), '/shopping'];
    const giveCash = async (list: string, amount: string, note: string) => {
      await junePage.goto(list);
      await junePage.getByRole('button', { name: 'Add a cash gift' }).click();
      await checkScreen(junePage);
      await junePage.getByLabel('Amount').fill(amount);
      await junePage.getByLabel('What it’s for (optional)').fill(note);
      await junePage.getByRole('button', { name: 'Save cash gift' }).click();
      await expect(junePage.getByText(note)).toBeVisible();
      await checkScreen(junePage);
    };
    const [noraBefore, theoBefore, samBefore] = [
      await everythingSentTo(noraPage, noraAddresses),
      await everythingSentTo(theoPage, theoAddresses),
      await everythingSentTo(sam, samAddresses),
    ];
    // Theo mustn't learn about June's cash for him.
    await giveCash(theoList, '53.19', 'Golf lesson');
    expect(await everythingSentTo(theoPage, theoAddresses)).toEqual(theoBefore);
    await giveCash(noraList, '60', 'Salon day');
    expect(await everythingSentTo(noraPage, noraAddresses)).toEqual(noraBefore);
    // Nor does an admin who shares spending with nobody.
    expect(await everythingSentTo(sam, samAddresses)).toEqual(samBefore);

    await theoPage.goto(noraList);
    await expect(theoPage.getByRole('status', { name: `Spending on ${nora}` })).toContainText('$87.31');
    await expect(theoPage.getByText(`From ${june}`)).toBeVisible();
    await theoPage.goto('/shopping');
    await expect(theoPage.getByText('Salon day')).toBeVisible();
    await checkScreen(theoPage);
    await junePage.getByRole('button', { name: 'Remove cash gift' }).click();
    await expect(junePage.getByRole('button', { name: 'Add a cash gift' })).toBeVisible();
    expect((await everythingSentTo(theoPage, [noraList])).join()).not.toContain('Salon day');
  });

  await test.step('an admin can end it, and each total is separate again', async () => {
    await sam.goto('/admin');
    await sam.getByRole('link', { name: `${theo} Joined` }).click();
    await sam.getByLabel('Shares spending with').selectOption('Nobody');
    await sam.getByRole('button', { name: 'Save sharing' }).click();
    await expect(sam.getByText('Saved.')).toBeVisible();
    await theoPage.goto(noraList);
    await expect(theoPage.getByRole('status', { name: `Your spending on ${nora}` })).toContainText('$20');
    await expect(theoPage.getByText('Already bought')).toBeVisible();
    expect((await everythingSentTo(theoPage, [noraList, '/shopping', '/account'])).join()).not.toContain(june);
  });

  await Promise.all([sam, noraPage, theoPage, junePage].map((person) => person.context().close()));
  expect(problems.flat()).toEqual([]);
});
