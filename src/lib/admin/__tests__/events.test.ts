import type { Viewer } from '@/lib/auth/account';
import { getEvent, getShopping, listEvents } from '@/lib/registry/reads';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { addEvent, changeEvent, deleteEvent, getEventSettings, setArchived, type EventInput } from '../events';

let test: TestDatabase;
let family: Awaited<ReturnType<typeof createFamily>>;
// Events don't need a recent sign-in.
const dad: Viewer = { id: 'user-dad', name: 'Dad', isAdmin: true, sessionId: 's', signedInRecently: false };
const nora: Viewer = { ...dad, id: 'user-nora', name: 'Nora' };
const reunion: EventInput = { name: 'Reunion', date: '2028-07-04', wrap: 'stars', listOwnerIds: 'everyone' };

beforeEach(async () => {
  test = openTestDatabase();
  family = await createFamily(test.db);
});
afterEach(() => test.close());

const listNames = async (eventId: string) =>
  (await getEvent(test.db, 'user-june', eventId)).people.map(({ name }) => name);

it('lets only an admin manage events', async () => {
  const before = JSON.stringify(await test.db.event.findMany());
  await expect(addEvent(test.db, nora, reunion)).rejects.toThrow('Not found');
  await expect(changeEvent(test.db, nora, 'event-holiday', reunion)).rejects.toThrow('Not found');
  await expect(setArchived(test.db, nora, 'event-holiday', true)).rejects.toThrow('Not found');
  await expect(getEventSettings(test.db, nora, 'event-holiday')).rejects.toThrow('Not found');
  expect(JSON.stringify(await test.db.event.findMany())).toBe(before);
});

it('adds an event for everyone', async () => {
  const result = await addEvent(test.db, dad, reunion);
  if (!result.success) throw new Error(result.error);
  expect(await getEventSettings(test.db, dad, result.id)).toEqual({ id: result.id, archived: false, ...reunion });
  expect(await listEvents(test.db, 'user-nora')).toContainEqual(
    expect.objectContaining({ name: 'Reunion', listOwners: 'everyone' }),
  );
  expect(await test.db.auditEntry.findMany({ select: { action: true, actorId: true, eventId: true } })).toEqual([
    { action: 'EVENT_ADDED', actorId: 'user-dad', eventId: result.id },
  ]);
});

it('adds an event where only some people have a list', async () => {
  const result = await addEvent(test.db, dad, { ...reunion, listOwnerIds: ['user-nora', 'user-theo', 'user-nora'] });
  if (!result.success) throw new Error(result.error);
  expect(await listNames(result.id)).toEqual(['Nora', 'Theo']);
});

it('refuses list owners who are unknown or turned off', async () => {
  await test.db.user.update({ where: { id: 'user-theo' }, data: { active: false } });
  for (const id of ['nobody', 'user-theo']) {
    expect(await addEvent(test.db, dad, { ...reunion, listOwnerIds: ['user-nora', id] })).toMatchObject({
      success: false,
      field: 'listOwnerIds',
    });
  }
  expect(await test.db.event.count()).toBe(2);
});

it('changes who has a list without losing anyone’s gifts', async () => {
  await changeEvent(test.db, dad, 'event-birthday', { ...reunion, listOwnerIds: ['user-theo'] });
  expect(await listNames('event-birthday')).toEqual(['Theo']);
  await changeEvent(test.db, dad, 'event-birthday', { ...reunion, listOwnerIds: ['user-nora'] });
  expect((await getEvent(test.db, 'user-june', 'event-birthday')).people).toEqual([
    { id: 'user-nora', name: 'Nora', itemCount: 1, boughtCount: 0 },
  ]);
});

it('keeps the place of someone who is turned off, for when they return', async () => {
  await test.db.user.update({ where: { id: 'user-nora' }, data: { active: false } });
  expect((await getEventSettings(test.db, dad, 'event-birthday')).listOwnerIds).toEqual([]);
  await changeEvent(test.db, dad, 'event-birthday', { ...reunion, listOwnerIds: ['user-theo'] });
  await test.db.user.update({ where: { id: 'user-nora' }, data: { active: true } });
  expect(await listNames('event-birthday')).toEqual(['Nora', 'Theo']);
});

it('makes an archived event read-only until it is reopened', async () => {
  await setArchived(test.db, dad, 'event-holiday', true);
  expect(await changeEvent(test.db, dad, 'event-holiday', reunion)).toMatchObject({ success: false });
  expect((await getEventSettings(test.db, dad, 'event-holiday')).name).toBe('Winter holiday');
  await setArchived(test.db, dad, 'event-holiday', false);
  expect(await changeEvent(test.db, dad, 'event-holiday', reunion)).toMatchObject({ success: true });
});

describe('deleting an event', () => {
  const recentDad = { ...dad, signedInRecently: true };
  const everything = async () =>
    JSON.stringify([
      await test.db.event.findMany(),
      await test.db.eventListOwner.findMany(),
      await test.db.item.findMany(),
      await test.db.purchase.findMany(),
      await test.db.cashGift.findMany(),
      await test.db.auditEntry.findMany(),
    ]);

  it('needs an admin who signed in recently', async () => {
    const before = await everything();
    await expect(deleteEvent(test.db, { ...nora, signedInRecently: true }, 'event-holiday')).rejects.toThrow('Not found');
    expect(await deleteEvent(test.db, dad, 'event-holiday')).toMatchObject({ success: false, code: 'SIGN_IN_AGAIN' });
    await expect(deleteEvent(test.db, recentDad, 'event-none')).rejects.toThrow('Not found');
    expect(await everything()).toBe(before);
  });

  it.each([false, true])('removes its lists and purchases, and nothing from other events (archived: %s)', async (archived) => {
    await family.buy('nora-mug', 'user-theo', 3000);
    await family.buy('dad-skillet', 'user-june', 4000);
    await family.buy('nora-kite', 'user-theo', 1500);
    await test.db.item.update({ where: { id: 'nora-book' }, data: { removedAt: new Date() } });
    await setArchived(test.db, dad, 'event-holiday', archived);
    expect(await deleteEvent(test.db, recentDad, 'event-holiday')).toEqual({ success: true });

    expect((await test.db.event.findMany()).map(({ id }) => id)).toEqual(['event-birthday']);
    expect((await test.db.item.findMany()).map(({ id }) => id)).toEqual(['nora-kite']);
    expect((await test.db.purchase.findMany()).map(({ itemId }) => itemId)).toEqual(['nora-kite']);
    expect((await getShopping(test.db, 'user-theo')).events.map(({ event }) => event.id)).toEqual(['event-birthday']);
    await expect(getEvent(test.db, 'user-theo', 'event-holiday')).rejects.toThrow('Not found');
  });

  it('works when only some people have a list', async () => {
    expect(await deleteEvent(test.db, recentDad, 'event-birthday')).toEqual({ success: true });
    expect(await test.db.eventListOwner.count()).toBe(0);
  });

  it('answers the same whether or not anything was bought', async () => {
    await family.buy('dad-skillet', 'user-june', 4000);
    await family.giveCash('user-dad', 'user-june', 5000);
    const bought = await deleteEvent(test.db, recentDad, 'event-holiday');
    expect(bought).toEqual(await deleteEvent(test.db, recentDad, 'event-birthday'));
  });

  it('keeps the audit log', async () => {
    await setArchived(test.db, dad, 'event-holiday', true);
    await deleteEvent(test.db, recentDad, 'event-holiday');
    expect(await test.db.auditEntry.findMany({ select: { action: true, actorId: true, eventId: true } })).toEqual([
      { action: 'EVENT_ARCHIVED', actorId: 'user-dad', eventId: null },
      { action: 'EVENT_DELETED', actorId: 'user-dad', eventId: null },
    ]);
  });
});

it('never looks at purchases', async () => {
  test.queries.length = 0;
  await changeEvent(test.db, dad, 'event-birthday', { ...reunion, listOwnerIds: ['user-theo'] });
  await setArchived(test.db, dad, 'event-birthday', true);
  await getEventSettings(test.db, dad, 'event-birthday');
  expect(test.queries.join()).not.toMatch(/Purchase|Item|CashGift/);
});
