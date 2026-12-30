import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { findInvite } from '../invites';

let test: TestDatabase;
beforeEach(() => {
  test = openTestDatabase();
});
afterEach(() => test.close());

function run(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [path.resolve('scripts/admin-link.mjs'), ...args], {
    encoding: 'utf8',
    env: { ...process.env, DATABASE_PATH: test.path, SITE_URL: 'https://gifts.example.com' },
  });
  const token = /https:\/\/gifts\.example\.com\/invite#([\w-]+)/.exec(stdout)?.[1];
  return { status, stdout, stderr, token };
}

describe('admin-link command', () => {
  it('creates the first admin and a link that works', async () => {
    const { status, token } = run('Sam');
    expect(status).toBe(0);
    expect(token).toHaveLength(43);
    expect(await findInvite(test.db, token)).toMatchObject({ user: { name: 'Sam' } });
    expect(await test.db.user.findMany({ select: { name: true, role: true, active: true } })).toEqual([
      { name: 'Sam', role: 'ADMIN', active: true },
    ]);
  });

  it('stores only a hash of the link and gives it 72 hours', async () => {
    const { token } = run('Sam');
    const invite = await test.db.invite.findFirstOrThrow();
    expect(JSON.stringify(invite)).not.toContain(token);
    expect((invite.expiresAt.getTime() - Date.now()) / 3_600_000).toBeCloseTo(72, 1);
  });

  it('gives an existing admin a new link, and ends their old access and links', async () => {
    const { dad, nora } = await createFamily(test.db);
    const now = new Date();
    for (const { id } of [dad, nora]) {
      await test.db.session.create({
        data: { id, token: id, userId: id, expiresAt: now, createdAt: now, updatedAt: now },
      });
      await test.db.passkey.create({
        data: { id, userId: id, credentialID: id, publicKey: 'x', counter: 0, deviceType: 'x', backedUp: true },
      });
    }
    const first = run('dad');
    const second = run('Dad');
    expect(await findInvite(test.db, first.token)).toBeNull();
    expect(await findInvite(test.db, second.token)).toMatchObject({ user: { id: dad.id } });
    expect(await test.db.session.findMany({ select: { userId: true } })).toEqual([{ userId: nora.id }]);
    expect(await test.db.passkey.findMany({ select: { userId: true } })).toEqual([{ userId: nora.id }]);
    expect(await test.db.auditEntry.findMany({ select: { action: true, actorId: true, subjectId: true } })).toEqual([
      { action: 'INVITE_CREATED', actorId: null, subjectId: dad.id },
      { action: 'INVITE_CREATED', actorId: null, subjectId: dad.id },
    ]);
  });

  it.each([['Nora'], ['Stranger'], []])('refuses anyone who is not an admin and changes nothing (%s)', async (...args) => {
    await createFamily(test.db);
    const { status, stdout, stderr } = run(...args);
    expect(status).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Dad');
    expect(await test.db.invite.count()).toBe(0);
    expect(await test.db.user.count()).toBe(4);
  });
});
