import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { removeExpired } from '../cleanup';

let test: TestDatabase;
beforeEach(() => {
  test = openTestDatabase();
});
afterEach(() => test.close());

it('clears expired sign-in attempts, sessions and links, and nothing else', async () => {
  await createFamily(test.db);
  const now = new Date();
  for (const [id, minutes] of [['old', -1], ['current', 1]] as const) {
    const expiresAt = new Date(now.getTime() + minutes * 60_000);
    const times = { createdAt: now, updatedAt: now, expiresAt };
    await test.db.verification.create({ data: { id, identifier: id, value: 'x', ...times } });
    await test.db.session.create({ data: { id, token: id, userId: 'user-nora', ...times } });
    await test.db.invite.create({ data: { id, tokenHash: id, userId: 'user-theo', expiresAt } });
  }
  await removeExpired(test.db, now);
  const ids = async (rows: Promise<{ id: string }[]>) => (await rows).map(({ id }) => id);
  expect(await ids(test.db.verification.findMany())).toEqual(['current']);
  expect(await ids(test.db.session.findMany())).toEqual(['current']);
  expect(await ids(test.db.invite.findMany())).toEqual(['current']);
  expect(await test.db.user.count()).toBe(4);
});
