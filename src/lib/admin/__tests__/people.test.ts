import type { Viewer } from '@/lib/auth/account';
import { findInvite } from '@/lib/auth/invites';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import {
  addPerson,
  createLink,
  getPerson,
  listAvailablePartners,
  listPeople,
  renamePerson,
  setActive,
  setAdmin,
  setPartner,
} from '../people';

let test: TestDatabase;
const dad: Viewer = { id: 'user-dad', name: 'Dad', isAdmin: true, sessionId: 's', signedInRecently: true };
const nora: Viewer = { ...dad, id: 'user-nora', name: 'Nora', isAdmin: false };

async function giveAccess(userId: string) {
  const now = new Date();
  await test.db.session.create({
    data: { id: userId, token: userId, userId, expiresAt: now, createdAt: now, updatedAt: now },
  });
  await test.db.passkey.create({
    data: { id: userId, userId, credentialID: userId, publicKey: 'x', counter: 0, deviceType: 'x', backedUp: true },
  });
}

const snapshot = async () =>
  JSON.stringify([
    await test.db.user.findMany(),
    await test.db.invite.findMany(),
    await test.db.session.findMany(),
    await test.db.passkey.findMany(),
    await test.db.auditEntry.findMany(),
  ]);
const admins = async () =>
  (await test.db.user.findMany({ where: { role: 'ADMIN', active: true } })).map(({ name }) => name).sort();

beforeEach(async () => {
  test = openTestDatabase();
  await createFamily(test.db);
});
afterEach(() => test.close());

describe('who may manage people', () => {
  const changes: [string, (viewer: Viewer) => Promise<unknown>][] = [
    ['add', (viewer) => addPerson(test.db, viewer, { name: 'Zoe', isAdmin: true, partnerId: null })],
    ['rename', (viewer) => renamePerson(test.db, viewer, 'user-theo', 'Zoe')],
    ['link', (viewer) => createLink(test.db, viewer, 'user-theo')],
    ['promote', (viewer) => setAdmin(test.db, viewer, 'user-nora', true)],
    ['share spending', (viewer) => setPartner(test.db, viewer, 'user-nora', 'user-theo')],
    ['turn off', (viewer) => setActive(test.db, viewer, 'user-theo', false)],
  ];

  it.each(changes)('refuses to %s for anyone who is not an active admin, whatever they claim', async (_name, change) => {
    await giveAccess('user-theo');
    const before = await snapshot();
    // isAdmin is true here to show that the database decides, not the caller.
    await expect(change({ ...nora, isAdmin: true })).rejects.toThrow('Not found');
    expect(await snapshot()).toBe(before);

    await test.db.user.update({ where: { id: 'user-dad' }, data: { active: false } });
    const turnedOff = await snapshot();
    await expect(change(dad)).rejects.toThrow('Not found');
    expect(await snapshot()).toBe(turnedOff);
  });

  it.each(changes)('needs a recent sign-in to %s', async (_name, change) => {
    const before = await snapshot();
    expect(await change({ ...dad, signedInRecently: false })).toMatchObject({ success: false, code: 'SIGN_IN_AGAIN' });
    expect(await snapshot()).toBe(before);
  });

  it('shows the list of people only to admins', async () => {
    await expect(listPeople(test.db, nora)).rejects.toThrow('Not found');
    await expect(getPerson(test.db, nora, 'user-theo')).rejects.toThrow('Not found');
    await expect(listAvailablePartners(test.db, nora)).rejects.toThrow('Not found');
  });
});

describe('listPeople', () => {
  it('says who has joined, who has a link and who needs one, and nothing about gifts', async () => {
    await giveAccess('user-dad');
    await createLink(test.db, dad, 'user-nora');
    await test.db.invite.create({ data: { userId: 'user-theo', tokenHash: 'old', expiresAt: new Date(0) } });
    await setActive(test.db, dad, 'user-june', false);
    test.queries.length = 0;
    const people = await listPeople(test.db, dad);
    expect(people.map(({ name, isAdmin, status }) => [name, isAdmin, status])).toEqual([
      ['Dad', true, 'joined'],
      ['Nora', false, 'invited'],
      ['Theo', false, 'needs-link'],
      ['Grandma June', false, 'off'],
    ]);
    expect(test.queries.join()).not.toMatch(/Purchase|Item/);
    expect(JSON.stringify(people)).not.toMatch(/hash|token/i);
  });
});

describe('addPerson', () => {
  it('creates the person with a link that works', async () => {
    const result = await addPerson(test.db, dad, { name: 'Zoe', isAdmin: false, partnerId: null });
    if (!result.success) throw new Error(result.error);
    expect(await findInvite(test.db, result.token)).toMatchObject({ user: { id: result.id, name: 'Zoe' } });
    expect(await admins()).toEqual(['Dad']);
    expect(await test.db.auditEntry.findMany({ select: { action: true, actorId: true, subjectId: true } })).toEqual([
      { action: 'PERSON_ADDED', actorId: 'user-dad', subjectId: result.id },
      { action: 'INVITE_CREATED', actorId: 'user-dad', subjectId: result.id },
    ]);
  });

  it('can create another admin', async () => {
    await addPerson(test.db, dad, { name: 'Mom', isAdmin: true, partnerId: null });
    expect(await admins()).toEqual(['Dad', 'Mom']);
  });

  it('refuses a name that is taken, even by someone turned off, so names stay clear', async () => {
    await setActive(test.db, dad, 'user-nora', false);
    expect(await addPerson(test.db, dad, { name: 'nora', isAdmin: false, partnerId: null })).toMatchObject({
      success: false,
      field: 'name',
    });
    const results = await Promise.all([1, 2].map(() => addPerson(test.db, dad, { name: 'Zoe', isAdmin: false, partnerId: null })));
    expect(results.filter(({ success }) => success)).toHaveLength(1);
  });
});

describe('renamePerson', () => {
  it('changes the name, allows a change of capitals and refuses a taken name', async () => {
    expect(await renamePerson(test.db, dad, 'user-nora', 'NORA')).toEqual({ success: true });
    expect(await renamePerson(test.db, dad, 'user-nora', 'Theo')).toMatchObject({ success: false, field: 'name' });
    expect((await getPerson(test.db, dad, 'user-nora')).name).toBe('NORA');
  });
});

describe('createLink', () => {
  it('ends the person’s old access right away', async () => {
    await giveAccess('user-nora');
    await giveAccess('user-theo');
    const first = await createLink(test.db, dad, 'user-nora');
    const second = await createLink(test.db, dad, 'user-nora');
    if (!first.success || !second.success) throw new Error('No link');
    expect(await findInvite(test.db, first.token)).toBeNull();
    expect(await findInvite(test.db, second.token)).not.toBeNull();
    expect((await test.db.session.findMany()).map(({ userId }) => userId)).toEqual(['user-theo']);
    expect((await test.db.passkey.findMany()).map(({ userId }) => userId)).toEqual(['user-theo']);
  });

  it('refuses for yourself, someone turned off or someone unknown', async () => {
    await giveAccess('user-dad');
    expect(await createLink(test.db, dad, 'user-dad')).toMatchObject({ success: false });
    expect(await test.db.passkey.count()).toBe(1);
    await setActive(test.db, dad, 'user-nora', false);
    expect(await createLink(test.db, dad, 'user-nora')).toMatchObject({ success: false });
    await expect(createLink(test.db, dad, 'nobody')).rejects.toThrow('Not found');
  });
});

describe('admins', () => {
  it('promotes and demotes other people', async () => {
    await setAdmin(test.db, dad, 'user-nora', true);
    expect(await admins()).toEqual(['Dad', 'Nora']);
    await setAdmin(test.db, dad, 'user-nora', false);
    expect(await admins()).toEqual(['Dad']);
  });

  it('never lets the last admin go, even when two admins remove each other at once', async () => {
    expect(await setAdmin(test.db, dad, 'user-dad', false)).toMatchObject({ success: false });
    expect(await setActive(test.db, dad, 'user-dad', false)).toMatchObject({ success: false });
    expect(await admins()).toEqual(['Dad']);

    await setAdmin(test.db, dad, 'user-nora', true);
    await Promise.allSettled([
      setAdmin(test.db, dad, 'user-nora', false),
      setActive(test.db, nora, 'user-dad', false),
    ]);
    expect(await admins()).toHaveLength(1);
  });
});

describe('setActive', () => {
  it('ends access when turned off, and needs a new link when turned back on', async () => {
    await giveAccess('user-nora');
    expect(await setActive(test.db, dad, 'user-nora', false)).toEqual({ success: true });
    expect(await test.db.session.count()).toBe(0);
    expect(await test.db.passkey.count()).toBe(0);
    await setActive(test.db, dad, 'user-nora', true);
    expect((await getPerson(test.db, dad, 'user-nora')).status).toBe('needs-link');
    expect(await test.db.item.count({ where: { ownerId: 'user-nora' } })).toBe(4);
  });
});

describe('sharing spending', () => {
  const partnerOf = async (id: string) => (await getPerson(test.db, dad, id)).partner?.name ?? null;

  it('works both ways, and either side can end it', async () => {
    expect(await setPartner(test.db, dad, 'user-dad', 'user-june')).toEqual({ success: true });
    expect([await partnerOf('user-dad'), await partnerOf('user-june')]).toEqual(['Grandma June', 'Dad']);
    expect(await setPartner(test.db, dad, 'user-june', null)).toEqual({ success: true });
    expect([await partnerOf('user-dad'), await partnerOf('user-june')]).toEqual([null, null]);
    expect(await test.db.auditEntry.findMany({ select: { action: true, subjectId: true } })).toEqual([
      { action: 'SHARING_STARTED', subjectId: 'user-dad' },
      { action: 'SHARING_STARTED', subjectId: 'user-june' },
      { action: 'SHARING_ENDED', subjectId: 'user-june' },
      { action: 'SHARING_ENDED', subjectId: 'user-dad' },
    ]);
  });

  it('can be set while adding someone', async () => {
    const result = await addPerson(test.db, dad, { name: 'Mom', isAdmin: true, partnerId: 'user-dad' });
    expect(result.success).toBe(true);
    expect(await partnerOf('user-dad')).toBe('Mom');
  });

  it('frees the old partner when someone changes to a new one', async () => {
    await setPartner(test.db, dad, 'user-dad', 'user-june');
    await setPartner(test.db, dad, 'user-dad', 'user-theo');
    expect([await partnerOf('user-dad'), await partnerOf('user-theo'), await partnerOf('user-june')]).toEqual(['Theo', 'Dad', null]);
  });

  it('changes and records nothing when the choice is the same', async () => {
    await setPartner(test.db, dad, 'user-dad', 'user-june');
    const before = await snapshot();
    expect(await setPartner(test.db, dad, 'user-june', 'user-dad')).toEqual({ success: true });
    expect(await setPartner(test.db, dad, 'user-theo', null)).toEqual({ success: true });
    expect(await snapshot()).toBe(before);
  });

  it('refuses someone who is taken, turned off, unknown or the same person, and changes nothing', async () => {
    await setPartner(test.db, dad, 'user-dad', 'user-june');
    await setActive(test.db, dad, 'user-theo', false);
    const before = await snapshot();
    for (const partnerId of ['user-june', 'user-theo', 'nobody', 'user-nora']) {
      expect(await setPartner(test.db, dad, 'user-nora', partnerId)).toMatchObject({ success: false, field: 'partnerId' });
      if (partnerId === 'user-nora') continue;
      expect(await addPerson(test.db, dad, { name: 'Zoe', isAdmin: false, partnerId })).toMatchObject({ success: false, field: 'partnerId' });
    }
    expect(await setPartner(test.db, dad, 'user-theo', 'user-nora')).toMatchObject({ success: false });
    expect(await snapshot()).toBe(before);
  });

  it('never puts three people together, even when two changes happen at once', async () => {
    const results = await Promise.all(['user-nora', 'user-theo'].map((id) => setPartner(test.db, dad, id, 'user-june')));
    expect(results.filter(({ success }) => success)).toHaveLength(1);
    expect(await test.db.user.count({ where: { spendingGroup: { not: null } } })).toBe(2);
  });

  it('offers only people who are free, and the current partner', async () => {
    await setPartner(test.db, dad, 'user-dad', 'user-june');
    const names = async (id?: string) => (await listAvailablePartners(test.db, dad, id)).map(({ name }) => name);
    expect(await names()).toEqual(['Nora', 'Theo']);
    expect(await names('user-nora')).toEqual(['Theo']);
    expect(await names('user-dad')).toEqual(['Grandma June', 'Nora', 'Theo']);
  });
});
