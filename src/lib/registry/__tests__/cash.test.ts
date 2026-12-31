import { eraseEvent } from '../events';
import { removeCashGift, setCashGift } from '../cash';
import { setPricePaid, buyItem } from '../purchases';
import { getEvent, getList, getShopping, listEvents } from '../reads';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';

let test: TestDatabase;
let family: Awaited<ReturnType<typeof createFamily>>;

beforeEach(async () => {
  test = openTestDatabase();
  family = await createFamily(test.db);
});
afterEach(() => test.close());

const HOLIDAY = 'event-holiday';
const salon = { amountCents: 6000, note: 'For a salon day' };
const give = (giverId: string, recipientId: string, gift: { amountCents: number; note: string | null } = salon) =>
  setCashGift(test.db, giverId, HOLIDAY, recipientId, gift);
const takeBack = (giverId: string, recipientId: string) => removeCashGift(test.db, giverId, HOLIDAY, recipientId);
const saved = async () =>
  (await test.db.cashGift.findMany({ orderBy: { createdAt: 'asc' } })).map(({ giverId, recipientId, amountCents, note }) => [
    giverId, recipientId, amountCents, note,
  ]);
const answer = (change: Promise<unknown>) => change.then(JSON.stringify, String);

async function shopperList(viewerId: string, ownerId: string) {
  const list = await getList(test.db, viewerId, HOLIDAY, ownerId);
  if (list.kind !== 'shopper') throw new Error('Expected the shopper view');
  return list;
}

/** Every page someone can load in this event, exactly as it would be sent. */
async function everythingFor(viewerId: string): Promise<string> {
  const people = ['user-dad', 'user-nora', 'user-theo', 'user-june'];
  return JSON.stringify([
    await listEvents(test.db, viewerId),
    await getEvent(test.db, viewerId, HOLIDAY),
    await getShopping(test.db, viewerId),
    ...(await Promise.all(people.map((id) => getList(test.db, viewerId, HOLIDAY, id)))),
  ]);
}

describe('giving cash', () => {
  it('keeps one gift for each giver and person, which the giver can change or take back', async () => {
    expect(await give('user-dad', 'user-nora')).toEqual({ success: true });
    expect(await give('user-dad', 'user-nora', { amountCents: 7500, note: null })).toEqual({ success: true });
    expect(await give('user-theo', 'user-nora', { amountCents: 1000, note: 'Car wash' })).toEqual({ success: true });
    expect(await saved()).toEqual([
      ['user-dad', 'user-nora', 7500, null],
      ['user-theo', 'user-nora', 1000, 'Car wash'],
    ]);
    expect(await takeBack('user-dad', 'user-nora')).toEqual({ success: true });
    expect(await saved()).toEqual([['user-theo', 'user-nora', 1000, 'Car wash']]);
  });

  it('keeps one gift even when the button is tapped twice at once', async () => {
    const results = await Promise.all([1, 2, 3].map(() => give('user-dad', 'user-nora')));
    expect(results).toEqual(Array(3).fill({ success: true }));
    expect(await saved()).toHaveLength(1);
  });

  it('works for someone whose list is empty', async () => {
    await give('user-nora', 'user-theo');
    expect(await shopperList('user-nora', 'user-theo')).toMatchObject({ items: [], spentCents: 6000, cash: { yours: salon } });
  });

  it('adds up with gifts, on the list and in Shopping', async () => {
    await buyItem(test.db, 'user-dad', 'nora-mug');
    await setPricePaid(test.db, 'user-dad', 'nora-mug', 1850);
    await give('user-dad', 'user-nora');
    await give('user-dad', 'user-theo', { amountCents: 500, note: null });
    expect(await shopperList('user-dad', 'user-nora')).toMatchObject({ spentCents: 7850, cash: { yours: salon, partners: null } });
    const { events } = await getShopping(test.db, 'user-dad');
    expect(events).toMatchObject([
      {
        totalCents: 8350,
        people: [
          { name: 'Nora', hasList: true, totalCents: 7850, gifts: [{ itemId: 'nora-mug' }], cash: [{ byPartner: false, ...salon }] },
          { name: 'Theo', hasList: true, totalCents: 500, gifts: [], cash: [{ byPartner: false, amountCents: 500, note: null }] },
        ],
      },
    ]);
  });

  it('refuses people who can’t give or can’t receive', async () => {
    await expect(give('user-nobody', 'user-nora')).rejects.toThrow('Not found');
    await expect(give('user-dad', 'user-nobody')).rejects.toThrow('Not found');
    // Theo has no list for Nora's birthday.
    await expect(setCashGift(test.db, 'user-dad', 'event-birthday', 'user-theo', salon)).rejects.toThrow('Not found');
    await expect(takeBack('user-dad', 'user-nora')).rejects.toThrow('Not found');
    await test.db.user.update({ where: { id: 'user-theo' }, data: { active: false } });
    await expect(give('user-theo', 'user-nora')).rejects.toThrow('Not found');
    await expect(give('user-dad', 'user-theo')).rejects.toThrow('Not found');
    expect(await saved()).toEqual([]);
  });

  it('is closed once the event is archived, but still counts', async () => {
    await give('user-dad', 'user-nora');
    await test.db.event.update({ where: { id: HOLIDAY }, data: { archivedAt: new Date() } });
    for (const change of [give('user-dad', 'user-nora', { amountCents: 1, note: null }), takeBack('user-dad', 'user-nora')]) {
      expect(await change).toMatchObject({ success: false, error: expect.stringContaining('archived') });
    }
    expect(await shopperList('user-dad', 'user-nora')).toMatchObject({ spentCents: 6000, cash: { yours: salon } });
  });

  it('goes away with its event', async () => {
    await give('user-dad', 'user-nora');
    await setCashGift(test.db, 'user-dad', 'event-birthday', 'user-nora', { amountCents: 5, note: null });
    await test.db.$transaction((tx) => eraseEvent(tx, HOLIDAY));
    expect(await saved()).toEqual([['user-dad', 'user-nora', 5, null]]);
  });
});

describe('the surprise', () => {
  it.each([
    ['the person it’s for', 'user-nora', 'user-nora'],
    ['an admin it’s for', 'user-dad', 'user-dad'],
    ['anyone else', 'user-june', 'user-nora'],
    ['an admin who didn’t give it', 'user-dad', 'user-nora'],
  ])('%s receives exactly the same data as before', async (_who, viewerId, recipientId) => {
    const before = await everythingFor(viewerId);
    await give('user-theo', recipientId, { amountCents: 4321, note: 'Secret salon' });
    expect(await everythingFor(viewerId)).toBe(before);
    await takeBack('user-theo', recipientId);
    expect(await everythingFor(viewerId)).toBe(before);
  });

  it('never even looks up cash when loading your own list', async () => {
    await give('user-theo', 'user-nora');
    test.queries.length = 0;
    await getList(test.db, 'user-nora', HOLIDAY, 'user-nora');
    expect(test.queries.length).toBeGreaterThan(0);
    expect(test.queries.filter((sql) => sql.includes('CashGift'))).toEqual([]);
  });

  it('gives you the same refusal for cash to yourself, whether or not someone gave you some', async () => {
    const probe = async () => [await answer(give('user-nora', 'user-nora')), await answer(takeBack('user-nora', 'user-nora'))];
    const before = await probe();
    expect(before).toEqual(Array(2).fill('AccessError: Not found'));
    await give('user-theo', 'user-nora');
    expect(await probe()).toEqual(before);
    expect(await saved()).toHaveLength(1);
  });
});

describe('sharing spending', () => {
  it('shows a couple each other’s cash for someone else, in one total', async () => {
    await family.pair('user-dad', 'user-june');
    await give('user-dad', 'user-nora');
    await give('user-june', 'user-nora', { amountCents: 1234, note: 'Car detailing' });
    const [dads, junes] = [salon, { amountCents: 1234, note: 'Car detailing' }];
    expect(await shopperList('user-dad', 'user-nora')).toMatchObject({ spentCents: 7234, cash: { yours: dads, partners: junes } });
    expect(await shopperList('user-june', 'user-nora')).toMatchObject({ spentCents: 7234, cash: { yours: junes, partners: dads } });
    const { events } = await getShopping(test.db, 'user-dad');
    expect(events).toMatchObject([
      { totalCents: 7234, people: [{ totalCents: 7234, cash: [{ byPartner: false, ...dads }, { byPartner: true, ...junes }] }] },
    ]);
  });

  it('shows nobody the cash their partner gives them', async () => {
    await family.pair('user-dad', 'user-june');
    const before = await everythingFor('user-dad');
    await give('user-june', 'user-dad', { amountCents: 4321, note: 'Secret salon' });
    expect(await everythingFor('user-dad')).toBe(before);
    expect((await getShopping(test.db, 'user-june')).events).toHaveLength(1);
  });

  it('lets nobody change what their partner gave', async () => {
    await family.pair('user-dad', 'user-june');
    await give('user-dad', 'user-nora');
    await expect(takeBack('user-june', 'user-nora')).rejects.toThrow('Not found');
    expect(await saved()).toHaveLength(1);
  });
});
