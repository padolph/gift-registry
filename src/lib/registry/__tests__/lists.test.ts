import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { addItem, addItems, changeItem, removeItem, reorderItems, type ItemInput } from '../lists';
import { getList, getShopping } from '../reads';

let test: TestDatabase;
let family: Awaited<ReturnType<typeof createFamily>>;
const kettle: ItemInput = { name: 'Kettle', description: 'Gooseneck', link: 'https://shop.example/k', priceCents: 4500, comment: null };

beforeEach(async () => {
  test = openTestDatabase();
  family = await createFamily(test.db);
});
afterEach(() => test.close());

const myNames = async (ownerId = 'user-nora', eventId = 'event-holiday') =>
  (await getList(test.db, ownerId, eventId, ownerId)).items.map(({ name }) => name);
const allItems = async () => JSON.stringify(await test.db.item.findMany({ orderBy: { id: 'asc' } }));

describe('who may change a list', () => {
  const changes: [string, (viewerId: string) => Promise<unknown>][] = [
    ['change', (viewerId) => changeItem(test.db, viewerId, 'nora-mug', kettle)],
    ['remove', (viewerId) => removeItem(test.db, viewerId, 'nora-mug')],
    ['reorder', (viewerId) => reorderItems(test.db, viewerId, 'event-holiday', ['nora-socks', 'nora-book', 'nora-mug'])],
  ];

  it.each(changes)('only the owner can %s, not even an admin', async (_name, change) => {
    const before = await allItems();
    for (const viewerId of ['user-theo', 'user-dad', 'nobody']) {
      await change(viewerId).then(
        (result) => expect(result).toMatchObject({ success: false }),
        (error: Error) => expect(error.message).toBe('Not found'),
      );
    }
    expect(await allItems()).toBe(before);
  });

  it('only people with a list in the event can add to it', async () => {
    await expect(addItem(test.db, 'user-theo', 'event-birthday', kettle)).rejects.toThrow('Not found');
    await expect(addItem(test.db, 'user-theo', 'nothing', kettle)).rejects.toThrow('Not found');
    expect(await addItem(test.db, 'user-nora', 'event-birthday', kettle)).toEqual({ success: true });
  });

  it('stops for someone turned off, and for someone whose list was taken away', async () => {
    await test.db.event.update({ where: { id: 'event-holiday' }, data: { everyoneHasList: false } });
    for (const change of [...changes.map(([, change]) => change), (id: string) => addItem(test.db, id, 'event-holiday', kettle)]) {
      await expect(change('user-nora')).rejects.toThrow('Not found');
    }
    await test.db.event.update({ where: { id: 'event-holiday' }, data: { everyoneHasList: true } });
    await test.db.user.update({ where: { id: 'user-nora' }, data: { active: false } });
    await expect(addItem(test.db, 'user-nora', 'event-holiday', kettle)).rejects.toThrow('Not found');
  });

  it('is closed once the event is archived', async () => {
    await test.db.event.update({ where: { id: 'event-holiday' }, data: { archivedAt: new Date() } });
    const before = await allItems();
    for (const change of [...changes.map(([, change]) => change), (id: string) => addItem(test.db, id, 'event-holiday', kettle)]) {
      expect(await change('user-nora')).toMatchObject({ success: false, error: expect.stringContaining('archived') });
    }
    expect(await allItems()).toBe(before);
  });
});

describe('changing a list', () => {
  it('adds to the end', async () => {
    await addItem(test.db, 'user-nora', 'event-holiday', kettle);
    expect((await myNames()).at(-1)).toBe('Kettle');
    const list = await getList(test.db, 'user-nora', 'event-holiday', 'user-nora');
    expect(list.items.at(-1)).toMatchObject(kettle);
  });

  it('adds many at once, in order, or none at all', async () => {
    const [one, two] = [{ ...kettle, name: 'One' }, { ...kettle, name: 'Two', description: '' }];
    expect(await addItems(test.db, 'user-nora', 'event-holiday', [one, two])).toEqual({ success: true });
    expect((await myNames()).slice(-2)).toEqual(['One', 'Two']);
    const before = await allItems();
    expect(await addItems(test.db, 'user-nora', 'event-holiday', Array(196).fill(one))).toEqual({
      success: false,
      error: 'A list can have up to 200 gifts, and yours has 5.',
    });
    await expect(addItems(test.db, 'user-theo', 'event-birthday', [one])).rejects.toThrow('Not found');
    expect(await allItems()).toBe(before);
  });

  it('counts only the gifts that its owner can see', async () => {
    await family.buy('nora-mug', 'user-theo');
    await removeItem(test.db, 'user-nora', 'nora-mug');
    expect(await addItems(test.db, 'user-nora', 'event-holiday', Array(199).fill(kettle))).toMatchObject({
      error: 'A list can have up to 200 gifts, and yours has 2.',
    });
    expect(await addItems(test.db, 'user-nora', 'event-holiday', Array(198).fill(kettle))).toEqual({ success: true });
  });

  it('limits how long a list can get', async () => {
    await test.db.item.createMany({
      data: Array.from({ length: 197 }, (_, i) => ({
        eventId: 'event-holiday', ownerId: 'user-nora', name: `${i}`, description: 'x', position: 10 + i,
      })),
    });
    expect(await addItem(test.db, 'user-nora', 'event-holiday', kettle)).toMatchObject({ success: false });
  });

  it('reorders, and refuses an order that does not match the list', async () => {
    expect(await reorderItems(test.db, 'user-nora', 'event-holiday', ['nora-socks', 'nora-mug', 'nora-book'])).toEqual({ success: true });
    expect(await myNames()).toEqual(['Gift nora-socks', 'Gift nora-mug', 'Gift nora-book']);
    for (const ids of [[], ['nora-mug'], ['nora-mug', 'nora-mug', 'nora-book'], ['nora-mug', 'nora-book', 'dad-skillet'],
      ['nora-mug', 'nora-book', 'nora-socks', 'nora-kite']]) {
      expect(await reorderItems(test.db, 'user-nora', 'event-holiday', ids)).toMatchObject({ success: false });
    }
    expect(await myNames()).toEqual(['Gift nora-socks', 'Gift nora-mug', 'Gift nora-book']);
  });

  it('keeps a removed item, marked as removed', async () => {
    await removeItem(test.db, 'user-nora', 'nora-mug');
    expect(await myNames()).toEqual(['Gift nora-book', 'Gift nora-socks']);
    expect((await test.db.item.findUniqueOrThrow({ where: { id: 'nora-mug' } })).removedAt).not.toBeNull();
    await expect(changeItem(test.db, 'user-nora', 'nora-mug', kettle)).rejects.toThrow('Not found');
  });
});

describe('when a gift has been bought', () => {
  const notices = async () => (await getShopping(test.db, 'user-theo')).events.flatMap(({ people }) => people.flatMap(({ gifts }) => gifts.map(({ notice }) => notice)));

  it('tells the buyer about a real change, but not about saving the same thing or reordering', async () => {
    await family.buy('nora-mug', 'user-theo', 900);
    const { name, description, link, priceCents, comment } = await test.db.item.findUniqueOrThrow({ where: { id: 'nora-mug' } });
    await changeItem(test.db, 'user-nora', 'nora-mug', { name, description, link, priceCents, comment });
    await reorderItems(test.db, 'user-nora', 'event-holiday', ['nora-socks', 'nora-mug', 'nora-book']);
    expect(await notices()).toEqual([null]);
    await changeItem(test.db, 'user-nora', 'nora-mug', kettle);
    expect(await notices()).toEqual(['changed']);
    await removeItem(test.db, 'user-nora', 'nora-mug');
    expect(await notices()).toEqual(['removed']);
  });

  it('gives the owner exactly the same answers either way, and never looks at purchases', async () => {
    const play = async () => {
      const answers = [
        await changeItem(test.db, 'user-nora', 'nora-mug', kettle),
        await reorderItems(test.db, 'user-nora', 'event-holiday', ['nora-socks', 'nora-mug', 'nora-book']),
        await removeItem(test.db, 'user-nora', 'nora-mug'),
        await getList(test.db, 'user-nora', 'event-holiday', 'user-nora'),
        await reorderItems(test.db, 'user-nora', 'event-holiday', ['nora-mug', 'nora-socks', 'nora-book']),
      ];
      return JSON.stringify(answers);
    };
    const unbought = await play();
    await test.close();
    test = openTestDatabase();
    family = await createFamily(test.db);
    for (const id of ['nora-mug', 'nora-book', 'nora-socks']) await family.buy(id, 'user-theo', 900);
    test.queries.length = 0;
    expect(await play()).toBe(unbought);
    expect(test.queries.join()).not.toContain('Purchase');
  });
});
