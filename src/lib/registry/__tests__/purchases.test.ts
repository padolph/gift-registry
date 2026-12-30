import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { changeItem, removeItem } from '../lists';
import { buyItem, setPricePaid, undoPurchase } from '../purchases';
import { getEvent, getList, getShopping } from '../reads';

let test: TestDatabase;
let family: Awaited<ReturnType<typeof createFamily>>;

beforeEach(async () => {
  test = openTestDatabase();
  family = await createFamily(test.db);
});
afterEach(() => test.close());

const buyers = async () => (await test.db.purchase.findMany()).map(({ itemId, buyerId }) => [itemId, buyerId]);
/** The answer, or the error's text, exactly as an action would see it. */
const answer = (change: Promise<unknown>) => change.then(JSON.stringify, String);

describe('buying', () => {
  it('records the buyer, the price and which version was bought', async () => {
    await test.db.item.update({ where: { id: 'nora-mug' }, data: { revision: 4 } });
    expect(await buyItem(test.db, 'user-theo', 'nora-mug')).toEqual({ success: true });
    expect(await setPricePaid(test.db, 'user-theo', 'nora-mug', 1850)).toEqual({ success: true });
    expect(await test.db.purchase.findMany()).toMatchObject([
      { itemId: 'nora-mug', buyerId: 'user-theo', pricePaidCents: 1850, itemRevision: 4 },
    ]);
  });

  it('accepts exactly one buyer when everyone taps at once', async () => {
    const people = ['user-theo', 'user-june', 'user-dad', 'user-theo', 'user-june', 'user-dad'];
    for (const itemId of ['nora-mug', 'nora-book', 'nora-socks']) {
      const results = await Promise.all(people.map((id) => buyItem(test.db, id, itemId)));
      const [winner] = (await buyers()).filter(([id]) => id === itemId);
      // The winner's second tap counts as a success too.
      const succeeded = results.flatMap(({ success }, index) => (success ? [people.at(index)] : []));
      expect(succeeded).toEqual(people.filter((id) => id === winner?.[1]));
      expect(results.find(({ success }) => !success)).toEqual({
        success: false,
        error: 'Someone else already bought this one.',
      });
    }
    expect(await buyers()).toHaveLength(3);
  });

  it('undoes only your own purchase, and frees the gift for someone else', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await expect(undoPurchase(test.db, 'user-june', 'nora-mug')).rejects.toThrow('Not found');
    await expect(setPricePaid(test.db, 'user-june', 'nora-mug', 5)).rejects.toThrow('Not found');
    expect(await buyers()).toEqual([['nora-mug', 'user-theo']]);
    expect(await undoPurchase(test.db, 'user-theo', 'nora-mug')).toEqual({ success: true });
    expect(await buyItem(test.db, 'user-june', 'nora-mug')).toEqual({ success: true });
  });

  it('lets nobody change what their partner bought', async () => {
    await family.pair('user-theo', 'user-june');
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await expect(undoPurchase(test.db, 'user-june', 'nora-mug')).rejects.toThrow('Not found');
    await expect(setPricePaid(test.db, 'user-june', 'nora-mug', 5)).rejects.toThrow('Not found');
    expect(await buyers()).toEqual([['nora-mug', 'user-theo']]);
  });

  it('refuses gifts you can’t see', async () => {
    await removeItem(test.db, 'user-nora', 'nora-mug');
    await expect(buyItem(test.db, 'user-theo', 'nora-mug')).rejects.toThrow('Not found');
    await expect(buyItem(test.db, 'user-theo', 'nothing')).rejects.toThrow('Not found');
    await test.db.user.update({ where: { id: 'user-nora' }, data: { active: false } });
    await expect(buyItem(test.db, 'user-theo', 'nora-book')).rejects.toThrow('Not found');
    await test.db.event.update({ where: { id: 'event-holiday' }, data: { everyoneHasList: false } });
    await expect(buyItem(test.db, 'user-theo', 'dad-skillet')).rejects.toThrow('Not found');
  });

  it('refuses someone who was turned off', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await test.db.user.update({ where: { id: 'user-theo' }, data: { active: false } });
    await expect(buyItem(test.db, 'user-theo', 'nora-book')).rejects.toThrow('Not found');
    await expect(undoPurchase(test.db, 'user-theo', 'nora-mug')).rejects.toThrow('Not found');
    await expect(setPricePaid(test.db, 'user-theo', 'nora-mug', 1)).rejects.toThrow('Not found');
    expect(await buyers()).toHaveLength(1);
  });

  it('is closed once the event is archived', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await test.db.event.update({ where: { id: 'event-holiday' }, data: { archivedAt: new Date() } });
    for (const change of [
      buyItem(test.db, 'user-theo', 'nora-book'),
      undoPurchase(test.db, 'user-theo', 'nora-mug'),
      setPricePaid(test.db, 'user-theo', 'nora-mug', 1),
    ]) {
      expect(await change).toMatchObject({ success: false, error: expect.stringContaining('archived') });
    }
    expect(await test.db.purchase.findMany()).toMatchObject([{ itemId: 'nora-mug', pricePaidCents: null }]);
  });

  it('lets a buyer undo or price a gift that its owner removed', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await removeItem(test.db, 'user-nora', 'nora-mug');
    expect(await setPricePaid(test.db, 'user-theo', 'nora-mug', 700)).toEqual({ success: true });
    expect(await undoPurchase(test.db, 'user-theo', 'nora-mug')).toEqual({ success: true });
    await expect(buyItem(test.db, 'user-theo', 'nora-mug')).rejects.toThrow('Not found');
  });
});

describe('the surprise', () => {
  it.each([
    ['a member', 'user-nora', 'nora-mug'],
    ['an admin', 'user-dad', 'dad-skillet'],
  ])('%s learns nothing by trying to buy, price or undo their own gift', async (_who, ownerId, itemId) => {
    const probe = async () => [
      await answer(buyItem(test.db, ownerId, itemId)),
      await answer(setPricePaid(test.db, ownerId, itemId, 5)),
      await answer(undoPurchase(test.db, ownerId, itemId)),
      await answer(getList(test.db, ownerId, 'event-holiday', ownerId)),
      await answer(getShopping(test.db, ownerId)),
    ];
    const before = await probe();
    expect(before.slice(0, 3)).toEqual(Array(3).fill('AccessError: Not found'));
    await buyItem(test.db, 'user-theo', itemId);
    expect(await probe()).toEqual(before);
    expect(await buyers()).toEqual([[itemId, 'user-theo']]);
    await undoPurchase(test.db, 'user-theo', itemId);
    expect(await probe()).toEqual(before);
  });

  it('never tells a second buyer who the first one was', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await setPricePaid(test.db, 'user-theo', 'nora-mug', 4321);
    const seen = [
      await answer(buyItem(test.db, 'user-june', 'nora-mug')),
      await answer(getList(test.db, 'user-june', 'event-holiday', 'user-nora')),
      await answer(getShopping(test.db, 'user-june')),
    ].join();
    expect(seen).not.toMatch(/theo|4321/i);
  });
});

describe('totals', () => {
  it('adds up per person and per event, for the buyer only', async () => {
    for (const [itemId, cents] of [['nora-mug', 1000], ['nora-book', null], ['june-kneeler', 250], ['nora-kite', 99]] as const) {
      await buyItem(test.db, 'user-theo', itemId);
      await setPricePaid(test.db, 'user-theo', itemId, cents);
    }
    const { events: shopping } = await getShopping(test.db, 'user-theo');
    expect(shopping.map(({ event, totalCents, people }) => [event.id, totalCents, people.map((p) => [p.name, p.totalCents])])).toEqual([
      ['event-birthday', 99, [['Nora', 99]]],
      ['event-holiday', 1250, [['Grandma June', 250], ['Nora', 1000]]],
    ]);
    expect(await getShopping(test.db, 'user-june')).toEqual({ partner: null, events: [] });
  });

  it('lists archived events last, and says whether each list can still be opened', async () => {
    await buyItem(test.db, 'user-theo', 'nora-kite');
    await buyItem(test.db, 'user-theo', 'june-kneeler');
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await test.db.event.update({ where: { id: 'event-birthday' }, data: { archivedAt: new Date() } });
    await test.db.user.update({ where: { id: 'user-june' }, data: { active: false } });
    const { events: shopping } = await getShopping(test.db, 'user-theo');
    expect(shopping.map(({ event, people }) => [event.id, people.map((p) => [p.name, p.hasList])])).toEqual([
      ['event-holiday', [['Grandma June', false], ['Nora', true]]],
      ['event-birthday', [['Nora', true]]],
    ]);
  });

  it('counts a changed gift once, at the price you paid', async () => {
    await buyItem(test.db, 'user-theo', 'nora-mug');
    await setPricePaid(test.db, 'user-theo', 'nora-mug', 800);
    await changeItem(test.db, 'user-nora', 'nora-mug', { name: 'Vase', description: 'Tall', link: null, priceCents: 99_00, comment: null });
    const list = await getList(test.db, 'user-theo', 'event-holiday', 'user-nora');
    expect(list).toMatchObject({ spentCents: 800 });
    expect((await getEvent(test.db, 'user-theo', 'event-holiday')).people.find(({ id }) => id === 'user-nora')).toMatchObject({ boughtCount: 1 });
  });
});
