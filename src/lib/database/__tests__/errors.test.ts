import { createFamily, openTestDatabase } from '@/lib/testing/family';

it('says nothing about the purchase when saving one fails, because errors end up in the logs', async () => {
  const test = openTestDatabase();
  try {
    await createFamily(test.db);
    const failure: unknown = await test.db.purchase
      .create({ data: { itemId: 'item-secret', itemRevision: 1, buyerId: 'buyer-secret', pricePaidCents: 424242 } })
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(Error);
    expect(`${JSON.stringify(failure)} ${(failure as Error).stack}`).not.toMatch(/secret|424242/);
  } finally {
    await test.close();
  }
});
