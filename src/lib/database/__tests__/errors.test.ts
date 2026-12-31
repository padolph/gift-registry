import { createFamily, openTestDatabase } from '@/lib/testing/family';

// Kept away from the calls below, because Prisma's errors quote the code around the call.
const purchase = { itemId: 'item-secret', itemRevision: 1, buyerId: 'buyer-secret', pricePaidCents: 424242 };
const cash = { eventId: 'event-holiday', recipientId: 'user-nora', giverId: 'giver-secret', amountCents: 424242, note: 'secret' };

async function expectNoSecrets(save: Promise<unknown>) {
  const failure: unknown = await save.catch((error: unknown) => error);
  expect(failure).toBeInstanceOf(Error);
  expect(`${JSON.stringify(failure)} ${(failure as Error).stack}`).not.toMatch(/secret|424242/);
}

it('says nothing about the purchase or cash gift when saving one fails, because errors end up in the logs', async () => {
  const test = openTestDatabase();
  try {
    await createFamily(test.db);
    await expectNoSecrets(test.db.purchase.create({ data: purchase }));
    await expectNoSecrets(test.db.cashGift.create({ data: cash }));
  } finally {
    await test.close();
  }
});
