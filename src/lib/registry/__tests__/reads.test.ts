import { AccessError } from '../access';
import { getEvent, getList, getPartner, getShopping, listEvents } from '../reads';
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
    await getPartner(db, userId),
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
    const { partner, events: shopping } = await getShopping(test.db, 'user-theo');
    expect(partner).toBeNull();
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
        gifts: [{ itemId: 'june-kneeler', name: 'Gift june-kneeler', byPartner: false, pricePaidCents: 6200, notice: null }],
        cash: [],
      },
      {
        id: 'user-nora',
        name: 'Nora',
        hasList: true,
        totalCents: 3000,
        gifts: [{ itemId: 'nora-mug', name: 'Gift nora-mug', byPartner: false, pricePaidCents: 3000, notice: null }],
        cash: [],
      },
    ]);
    expect(JSON.stringify(shopping)).not.toContain('7777');
  });
});

describe('shared spending', () => {
  const holidayFor = async (viewerId: string) => {
    const { events } = await getShopping(test.db, viewerId);
    return events.find(({ event }) => event.id === 'event-holiday');
  };

  it('adds up what both people spent on someone else, the same for each of them', async () => {
    await family.pair('user-dad', 'user-june');
    await family.buy('nora-mug', 'user-dad', 3000);
    await family.buy('nora-book', 'user-june', 1234);
    for (const [viewerId, partner] of [['user-dad', 'Grandma June'], ['user-june', 'Dad']] as const) {
      expect(await getPartner(test.db, viewerId)).toBe(partner);
      expect(await getList(test.db, viewerId, 'event-holiday', 'user-nora')).toMatchObject({ partner, spentCents: 4234 });
      expect(await holidayFor(viewerId)).toMatchObject({ totalCents: 4234, people: [{ name: 'Nora', totalCents: 4234 }] });
    }
    const asDad = await holidayFor('user-dad');
    expect(asDad?.people[0]?.gifts.map(({ itemId, byPartner }) => [itemId, byPartner])).toEqual([
      ['nora-mug', false],
      ['nora-book', true],
    ]);
  });

  it('shows someone their partner’s gift for them in no way at all', async () => {
    await family.pair('user-dad', 'user-june');
    await family.buy('nora-mug', 'user-june', 3000);
    const before = await ownView('user-dad');
    expect(before).toContain('3000');
    await family.buy('dad-skillet', 'user-june', 4321);
    expect(await ownView('user-dad')).toBe(before);
    await test.db.item.update({ where: { id: 'dad-skillet' }, data: { revision: { increment: 1 } } });
    await test.db.purchase.update({ where: { itemId: 'dad-skillet' }, data: { pricePaidCents: null } });
    expect(await ownView('user-dad')).toBe(before);

    // June still sees it, as only her own.
    expect((await holidayFor('user-june'))?.people.map(({ name, gifts }) => [name, gifts.length])).toEqual([
      ['Dad', 1],
      ['Nora', 1],
    ]);
  });

  it('leaves out a whole event when the only gift in it is for you', async () => {
    await family.pair('user-dad', 'user-june');
    await family.buy('dad-skillet', 'user-june', 4321);
    expect((await getShopping(test.db, 'user-dad')).events).toEqual([]);
  });

  it('shows only your own spending on your partner’s list, and says the same whether or not they were bought anything', async () => {
    await family.pair('user-dad', 'user-june');
    expect(await getList(test.db, 'user-dad', 'event-holiday', 'user-june')).toMatchObject({ partner: null, spentCents: 0 });
    await family.buy('june-kneeler', 'user-dad', 6200);
    expect(await getList(test.db, 'user-dad', 'event-holiday', 'user-june')).toMatchObject({ partner: null, spentCents: 6200 });
  });

  it('shows which gifts your partner bought, and still sees one the owner took off the list', async () => {
    await family.pair('user-dad', 'user-june');
    await family.buy('nora-mug', 'user-june', 3000);
    await family.buy('nora-book', 'user-theo', 7777);
    await test.db.item.update({ where: { id: 'nora-mug' }, data: { removedAt: new Date() } });
    const list = await getList(test.db, 'user-dad', 'event-holiday', 'user-nora');
    expect(list.items.map((item) => ('purchase' in item ? item.purchase : null))).toEqual([
      { status: 'bought-by-partner', pricePaidCents: 3000, notice: 'removed' },
      { status: 'bought-by-someone-else' },
      { status: 'available' },
    ]);
    expect(JSON.stringify([list, await getShopping(test.db, 'user-dad')])).not.toMatch(/7777|Theo/);
  });

  it('tells nobody outside the pair anything', async () => {
    await family.buy('nora-mug', 'user-june', 3000);
    const view = async (viewerId: string) =>
      JSON.stringify([await ownView(viewerId), await getList(test.db, viewerId, 'event-holiday', viewerId === 'user-nora' ? 'user-dad' : 'user-nora')]);
    const before = await Promise.all(['user-theo', 'user-nora'].map(view));
    await family.pair('user-dad', 'user-june');
    expect(await Promise.all(['user-theo', 'user-nora'].map(view))).toEqual(before);
  });

  it('still counts a partner whose account is off', async () => {
    await family.pair('user-dad', 'user-june');
    await family.buy('nora-mug', 'user-june', 3000);
    await test.db.user.update({ where: { id: 'user-june' }, data: { active: false } });
    expect((await holidayFor('user-dad'))?.totalCents).toBe(3000);
  });
});

describe('access', () => {
  const reads = (userId: string) => [
    () => listEvents(test.db, userId),
    () => getEvent(test.db, userId, 'event-holiday'),
    () => getList(test.db, userId, 'event-holiday', 'user-nora'),
    () => getShopping(test.db, userId),
    () => getPartner(test.db, userId),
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
