import { AccessError } from '../access';
import { getEvent, getList, getShopping, listEvents } from '../reads';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';

let test: TestDatabase;
let family: Awaited<ReturnType<typeof createFamily>>;

beforeEach(async () => {
  test = openTestDatabase();
  family = await createFamily(test.db);
});
afterEach(() => test.close());

/** Everything someone can load about their own lists, exactly as it would be sent. */
async function ownView(userId: string): Promise<string> {
  const { db } = test;
  const holiday = await getEvent(db, userId, 'event-holiday');
  return JSON.stringify([
    await listEvents(db, userId),
    holiday.myList,
    holiday.people.filter((person) => person.id === userId),
    await getList(db, userId, 'event-holiday', userId),
    await getShopping(db, userId),
  ]);
}

describe('the surprise', () => {
  it.each([
    ['a member', 'user-nora', 'nora-mug'],
    ['an admin', 'user-dad', 'dad-skillet'],
  ])('%s receives exactly the same data before and after their gift is bought', async (_who, ownerId, itemId) => {
    const before = await ownView(ownerId);
    await family.buy(itemId, 'user-theo', 4321);
    expect(await ownView(ownerId)).toBe(before);
    await test.db.purchase.update({ where: { itemId }, data: { pricePaidCents: 999 } });
    expect(await ownView(ownerId)).toBe(before);
    await test.db.purchase.delete({ where: { itemId } });
    expect(await ownView(ownerId)).toBe(before);
  });

  it('never even looks up purchases when loading your own list', async () => {
    await family.buy('nora-mug', 'user-theo');
    test.queries.length = 0;
    await getList(test.db, 'user-nora', 'event-holiday', 'user-nora');
    expect(test.queries.length).toBeGreaterThan(0);
    expect(test.queries.filter((sql) => sql.includes('Purchase'))).toEqual([]);
  });

  it('gives an owner only the fields they typed in', async () => {
    const list = await getList(test.db, 'user-nora', 'event-holiday', 'user-nora');
    expect(list).toEqual({
      kind: 'owner',
      event: { id: 'event-holiday', name: 'Winter holiday', date: '2027-12-25', wrap: 'pine', archived: false },
      items: ['nora-mug', 'nora-book', 'nora-socks'].map((id) => ({
        id,
        name: `Gift ${id}`,
        description: `About ${id}`,
        link: null,
        priceCents: 1000,
        comment: null,
      })),
    });
  });

  it('removes an item for its owner the same way whether or not it was bought', async () => {
    await family.buy('nora-mug', 'user-theo');
    await test.db.item.updateMany({
      where: { id: { in: ['nora-mug', 'nora-book'] } },
      data: { removedAt: new Date() },
    });
    const list = await getList(test.db, 'user-nora', 'event-holiday', 'user-nora');
    expect(list.items.map((item) => item.id)).toEqual(['nora-socks']);
    expect((await getEvent(test.db, 'user-nora', 'event-holiday')).myList).toEqual({ itemCount: 1 });
  });
});

describe('shopping for someone else', () => {
  it('shows what is bought, but never by whom or for how much', async () => {
    await family.buy('nora-mug', 'user-theo', 4321);
    const list = await getList(test.db, 'user-june', 'event-holiday', 'user-nora');
    expect(list.items.map((item) => ('purchase' in item ? item.purchase : null))).toEqual([
      { status: 'bought-by-someone-else' },
      { status: 'available' },
      { status: 'available' },
    ]);
    const sent = JSON.stringify([list, await getEvent(test.db, 'user-june', 'event-holiday')]);
    expect(sent).not.toContain('4321');
    expect(JSON.stringify(list)).not.toMatch(/user-theo|Theo/);
  });

  it('gives an admin nothing extra', async () => {
    await family.buy('nora-mug', 'user-theo', 4321);
    const asAdmin = await getList(test.db, 'user-dad', 'event-holiday', 'user-nora');
    const asMember = await getList(test.db, 'user-june', 'event-holiday', 'user-nora');
    expect(JSON.stringify(asAdmin)).toBe(JSON.stringify(asMember));
  });

  it('shows you your own purchases and adds up what you paid', async () => {
    await family.buy('nora-mug', 'user-theo', 3000);
    await family.buy('nora-book', 'user-theo', null);
    await family.buy('nora-socks', 'user-june', 9999);
    const list = await getList(test.db, 'user-theo', 'event-holiday', 'user-nora');
    if (list.kind !== 'shopper') throw new Error('Expected the shopper view');
    expect(list.spentCents).toBe(3000);
    expect(list.items.map((item) => item.purchase)).toEqual([
      { status: 'bought-by-you', pricePaidCents: 3000, notice: null },
      { status: 'bought-by-you', pricePaidCents: null, notice: null },
      { status: 'bought-by-someone-else' },
    ]);
  });

  it('tells only the buyer that a gift was changed or removed', async () => {
    await family.buy('nora-mug', 'user-theo');
    await family.buy('nora-book', 'user-theo');
    await test.db.item.update({ where: { id: 'nora-mug' }, data: { revision: { increment: 1 } } });
    await test.db.item.update({ where: { id: 'nora-book' }, data: { removedAt: new Date() } });

    const buyer = await getList(test.db, 'user-theo', 'event-holiday', 'user-nora');
    expect(buyer.items.map((item) => ('purchase' in item ? item.purchase : null))).toEqual([
      { status: 'bought-by-you', pricePaidCents: null, notice: 'changed' },
      { status: 'bought-by-you', pricePaidCents: null, notice: 'removed' },
      { status: 'available' },
    ]);
    const other = await getList(test.db, 'user-june', 'event-holiday', 'user-nora');
    expect(other.items.map((item) => item.id)).toEqual(['nora-mug', 'nora-socks']);
    expect(JSON.stringify(other)).not.toContain('changed');
  });
});

describe('events', () => {
  it('lists upcoming events first, then archived ones', async () => {
    await test.db.event.update({ where: { id: 'event-birthday' }, data: { archivedAt: new Date() } });
    const events = await listEvents(test.db, 'user-theo');
    expect(events.map(({ id, archived }) => [id, archived])).toEqual([
      ['event-holiday', false],
      ['event-birthday', true],
    ]);
  });

  it('counts gifts for other people, and leaves you out of your own counts', async () => {
    await family.buy('nora-mug', 'user-theo');
    const event = await getEvent(test.db, 'user-dad', 'event-holiday');
    expect(event.myList).toEqual({ itemCount: 1 });
    expect(event.people).toEqual([
      { id: 'user-june', name: 'Grandma June', itemCount: 1, boughtCount: 0 },
      { id: 'user-nora', name: 'Nora', itemCount: 3, boughtCount: 1 },
      { id: 'user-theo', name: 'Theo', itemCount: 0, boughtCount: 0 },
    ]);
  });

  it('gives lists only to the people chosen for the event', async () => {
    const event = await getEvent(test.db, 'user-theo', 'event-birthday');
    expect(event.myList).toBeNull();
    expect(event.people.map((person) => person.id)).toEqual(['user-nora']);
    await expect(getList(test.db, 'user-theo', 'event-birthday', 'user-theo')).rejects.toThrow(AccessError);
    await expect(getList(test.db, 'user-theo', 'event-birthday', 'user-dad')).rejects.toThrow(AccessError);
  });
});

describe('shopping summary', () => {
  it('shows only your own purchases, with totals per person and event', async () => {
    await family.buy('nora-mug', 'user-theo', 3000);
    await family.buy('nora-kite', 'user-theo', 1500);
    await family.buy('june-kneeler', 'user-theo', 6200);
    await family.buy('nora-book', 'user-june', 7777);
    const shopping = await getShopping(test.db, 'user-theo');
    expect(shopping.map(({ event, totalCents }) => [event.id, totalCents])).toEqual([
      ['event-birthday', 1500],
      ['event-holiday', 9200],
    ]);
    expect(shopping[1]?.people).toEqual([
      {
        id: 'user-june',
        name: 'Grandma June',
        hasList: true,
        totalCents: 6200,
        gifts: [{ itemId: 'june-kneeler', name: 'Gift june-kneeler', pricePaidCents: 6200, notice: null }],
      },
      {
        id: 'user-nora',
        name: 'Nora',
        hasList: true,
        totalCents: 3000,
        gifts: [{ itemId: 'nora-mug', name: 'Gift nora-mug', pricePaidCents: 3000, notice: null }],
      },
    ]);
    expect(JSON.stringify(shopping)).not.toContain('7777');
  });
});

describe('access', () => {
  const reads = (userId: string) => [
    () => listEvents(test.db, userId),
    () => getEvent(test.db, userId, 'event-holiday'),
    () => getList(test.db, userId, 'event-holiday', 'user-nora'),
    () => getShopping(test.db, userId),
  ];

  it('refuses unknown and deactivated users everywhere', async () => {
    await test.db.user.update({ where: { id: 'user-theo' }, data: { active: false } });
    for (const read of [...reads('user-theo'), ...reads('user-nobody'), ...reads('')]) {
      await expect(read()).rejects.toThrow(AccessError);
    }
  });

  it('hides a deactivated person’s list but still counts what they bought', async () => {
    await family.buy('nora-mug', 'user-june');
    await test.db.user.update({ where: { id: 'user-june' }, data: { active: false } });
    const event = await getEvent(test.db, 'user-theo', 'event-holiday');
    expect(event.people.map((person) => person.id)).toEqual(['user-dad', 'user-nora']);
    expect(event.people[1]?.boughtCount).toBe(1);
    await expect(getList(test.db, 'user-theo', 'event-holiday', 'user-june')).rejects.toThrow(AccessError);
  });

  it('gives the same error for every kind of missing thing', async () => {
    const errors = await Promise.all(
      [
        getEvent(test.db, 'user-theo', 'event-none'),
        getList(test.db, 'user-theo', 'event-none', 'user-nora'),
        getList(test.db, 'user-theo', 'event-holiday', 'user-none'),
      ].map((read) => read.then(() => 'no error', (error: Error) => error.message)),
    );
    expect(new Set(errors)).toEqual(new Set(['Not found']));
  });
});

describe('the database', () => {
  it('refuses a second buyer, even when two people buy at the same moment', async () => {
    const results = await Promise.allSettled([
      family.buy('nora-mug', 'user-theo'),
      family.buy('nora-mug', 'user-june'),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await test.db.purchase.count({ where: { itemId: 'nora-mug' } })).toBe(1);
  });

  it('will not delete people or gifts that purchases depend on', async () => {
    await family.buy('nora-mug', 'user-theo');
    await expect(test.db.user.delete({ where: { id: 'user-theo' } })).rejects.toThrow();
    await expect(test.db.item.delete({ where: { id: 'nora-mug' } })).rejects.toThrow();
  });
});
