import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { listPasskeys, removePasskey, signOutOtherDevices, type Viewer } from '../account';

let test: TestDatabase;
const nora: Viewer = { id: 'user-nora', name: 'Nora', isAdmin: false, sessionId: 'nora-phone', signedInRecently: true };

beforeEach(async () => {
  test = openTestDatabase();
  await createFamily(test.db);
  const now = new Date();
  for (const [id, userId] of [['nora-phone', nora.id], ['nora-laptop', nora.id], ['theo-phone', 'user-theo']] as const) {
    await test.db.session.create({ data: { id, token: id, userId, expiresAt: now, createdAt: now, updatedAt: now } });
    await test.db.passkey.create({
      data: { id, userId, name: id, credentialID: id, publicKey: 'x', counter: 0, deviceType: 'x', backedUp: true, createdAt: now },
    });
  }
});
afterEach(() => test.close());

const passkeyIds = async () => (await test.db.passkey.findMany({ orderBy: { id: 'asc' } })).map(({ id }) => id);
const sessionIds = async () => (await test.db.session.findMany({ orderBy: { id: 'asc' } })).map(({ id }) => id);

it('lists only the viewer’s passkeys, without key material', async () => {
  const passkeys = await listPasskeys(test.db, nora);
  expect(passkeys.map(({ id }) => id).sort()).toEqual(['nora-laptop', 'nora-phone']);
  expect(Object.keys(passkeys[0] ?? {}).sort()).toEqual(['addedOn', 'id', 'name']);
});

it('removes a passkey and signs out the viewer’s other devices', async () => {
  expect(await removePasskey(test.db, nora, 'nora-laptop')).toEqual({ success: true });
  expect(await passkeyIds()).toEqual(['nora-phone', 'theo-phone']);
  expect(await sessionIds()).toEqual(['nora-phone', 'theo-phone']);
  expect(await test.db.auditEntry.findMany({ select: { action: true, subjectId: true } })).toEqual([
    { action: 'PASSKEY_REMOVED', subjectId: nora.id },
  ]);
});

it('never removes the last passkey, even when two requests race', async () => {
  const results = await Promise.all([
    removePasskey(test.db, nora, 'nora-laptop'),
    removePasskey(test.db, nora, 'nora-phone'),
  ]);
  expect(results.filter(({ success }) => success)).toHaveLength(1);
  expect((await passkeyIds()).filter((id) => id.startsWith('nora'))).toHaveLength(1);
});

it('cannot touch someone else’s passkey', async () => {
  expect(await removePasskey(test.db, nora, 'theo-phone')).toMatchObject({ success: false });
  expect(await passkeyIds()).toHaveLength(3);
  expect(await sessionIds()).toHaveLength(3);
});

it('needs a recent sign-in to remove a passkey', async () => {
  const stale = { ...nora, signedInRecently: false };
  expect(await removePasskey(test.db, stale, 'nora-laptop')).toMatchObject({ success: false, code: 'SIGN_IN_AGAIN' });
  expect(await passkeyIds()).toHaveLength(3);
});

it('signs out the viewer’s other devices and nobody else’s', async () => {
  await signOutOtherDevices(test.db, nora);
  expect(await sessionIds()).toEqual(['nora-phone', 'theo-phone']);
});
