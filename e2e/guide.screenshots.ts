import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDevice, addEvent, addGift, addPerson, createAdminLink, join, openList } from './devices';

const size = { width: 393, height: 852 };
const sharp = 2;

/** Saves what's on the screen as a picture for the README, from the top or centered on one element. */
async function picture(page: Page, name: string, center?: Locator): Promise<void> {
  // Otherwise the button that was just clicked looks pressed.
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    // Without this, every release would make the pictures look out of date.
    for (const text of document.querySelectorAll<HTMLElement>('header span')) {
      if (/^v\d/.test(text.textContent)) text.style.visibility = 'hidden';
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  await center?.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await page.evaluate(async () => {
    // Buttons fade between colors, so wait for the final ones.
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  });
  await page.screenshot({ path: `docs/images/${name}.png` });
}

const buy = async (page: Page, gift: string, price: string) => {
  await page.getByRole('button', { name: `Mark as bought: ${gift}` }).click();
  const group = page.getByRole('group', { name: `Buying ${gift}` });
  await group.getByLabel('Price you paid').fill(price);
  await group.getByRole('button', { name: 'Save price' }).click();
  await expect(group.getByText(/^You paid /)).toBeVisible();
};

test('take the pictures', async ({ browser }) => {
  test.setTimeout(90_000);
  const holiday = 'Winter holiday';
  const sam = await join(browser, createAdminLink('Sam'), size, sharp);
  const robin = await join(browser, await addPerson(sam, 'Robin', { admin: true, partner: 'Sam' }), size, sharp);
  const theo = await join(browser, await addPerson(sam, 'Theo'), size, sharp);
  const noraLink = await addPerson(sam, 'Nora');
  await addPerson(sam, 'Grandma June');

  const nora = await (await browser.newContext({ viewport: size, deviceScaleFactor: sharp })).newPage();
  await addDevice(nora);
  await nora.goto(noraLink);
  await expect(nora.getByRole('heading', { name: 'Hi, Nora' })).toBeVisible();
  await picture(nora, 'join');
  await nora.getByRole('button', { name: 'Create my passkey' }).click();
  await expect(nora).toHaveURL(/\/account$/);

  await sam.goto('/admin/events/new');
  await sam.getByLabel('Name').fill('Nora’s birthday');
  await sam.getByLabel('Date').fill('2028-07-14');
  await sam.getByRole('radio', { name: 'Stripes' }).check();
  await sam.getByRole('radio', { name: 'Only certain people' }).check();
  await sam.getByRole('checkbox', { name: 'Nora' }).check();
  await sam.getByRole('button', { name: 'Add event' }).click();
  await expect(sam.getByRole('link', { name: 'Nora’s birthday' })).toBeVisible();
  await addEvent(sam, holiday);
  await addEvent(sam, 'Test party', 'Stars');

  await openList(nora, holiday, 'Your list');
  await addGift(nora, { name: 'Stoneware mug', description: 'The big one, in blue or green', price: '32', link: 'https://shop.example/mug' });
  await addGift(nora, { name: 'Field guide to western birds', description: 'The newest edition, in paperback', price: '24.50' });
  await addGift(nora, { name: 'Wool hiking socks', description: 'Medium, any color', price: '18' });
  await picture(nora, 'your-list');
  await nora.getByRole('button', { name: 'Add a gift' }).click();
  await nora.getByLabel('Name').fill('Watercolor set');
  await nora.getByLabel('Description').fill('A small travel set with 12 colors');
  await nora.getByLabel('Price (optional)').fill('27.95');
  await picture(nora, 'add-a-gift');

  await openList(nora, holiday, 'Your list');
  await nora.getByRole('link', { name: 'Import or export' }).click();
  await expect(nora.getByRole('heading', { level: 1, name: 'Import or export' })).toBeVisible();
  await picture(nora, 'ai-instructions');
  await nora.getByLabel('List to import').fill(JSON.stringify([
    { name: 'Large stoneware mug', description: 'Any color but red', link: 'https://shop.example/mug?size=large' },
    { name: 'Garden trowel', description: 'With a wooden handle', price: 14 },
    { name: 'Puzzle', description: '1000 pieces, a map or a garden', link: 'https://games.example/puzzle', price: 19 },
  ]));
  await nora.getByRole('button', { name: 'Review gifts' }).click();
  await picture(nora, 'import', nora.getByRole('region', { name: 'Might be a repeat' }));

  await openList(theo, holiday, 'Your list');
  await addGift(theo, { name: 'Headlamp', description: 'Rechargeable', price: '45' });
  await addGift(theo, { name: 'Chess set', description: 'Wooden, with a folding board', price: '38' });

  await openList(theo, holiday, 'Nora');
  await buy(theo, 'Wool hiking socks', '16');
  await openList(robin, holiday, 'Nora');
  await buy(robin, 'Field guide to western birds', '22.75');
  await openList(robin, holiday, 'Theo');
  await buy(robin, 'Headlamp', '41.50');
  await openList(sam, holiday, 'Nora');
  await buy(sam, 'Stoneware mug', '28.75');
  await sam.reload();
  await picture(sam, 'buying', sam.getByRole('group', { name: 'Buying Stoneware mug' }));

  await sam.getByRole('button', { name: 'Add a cash gift' }).click();
  await sam.getByLabel('Amount').fill('40');
  await sam.getByLabel('What it’s for (optional)').fill('A haircut, and lunch out after');
  await picture(sam, 'add-cash', sam.getByRole('group', { name: 'Your cash gift' }));
  await sam.getByRole('button', { name: 'Save cash gift' }).click();
  await expect(sam.getByRole('button', { name: 'Remove cash gift' })).toBeVisible();
  await picture(sam, 'cash-gift', sam.getByRole('group', { name: 'Your cash gift' }));

  await sam.goto('/shopping');
  await picture(sam, 'shopping');
  await sam.goto('/');
  await picture(sam, 'events');
  await sam.goto('/admin');
  await picture(sam, 'admin');
  await sam.goto('/admin/people/new');
  await sam.getByLabel('Name').fill('Grandpa Lou');
  await sam.getByLabel('Shares spending with').selectOption('Grandma June');
  await picture(sam, 'add-a-person');
  await sam.goto('/admin');
  await sam.getByRole('link', { name: 'Test party' }).click();
  await sam.getByRole('button', { name: 'Delete event' }).click();
  await picture(sam, 'delete-an-event', sam.getByRole('button', { name: 'Delete Test party' }));
});
