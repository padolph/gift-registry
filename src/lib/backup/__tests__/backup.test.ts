import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { Viewer } from '@/lib/auth/account';
import { migrate } from '@/lib/database/migrate';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { checkBackup, createBackup, listCopies, restoreBackup, type BackupSource } from '../backup';
import { keepNightlyCopy } from '../copies';
import { encryptBackup } from '../encryptedFile';

const passphrase = 'correct horse battery';
const dad: Viewer = { id: 'user-dad', name: 'Dad', isAdmin: true, sessionId: 's', signedInRecently: true };

let test: TestDatabase;
const others: TestDatabase[] = [];

beforeEach(async () => {
  test = openTestDatabase();
  const family = await createFamily(test.db);
  await family.buy('nora-mug', 'user-theo', 4321);
  await family.giveCash('user-nora', 'user-theo', 6000, 'Salon');
  await test.db.item.update({ where: { id: 'nora-book' }, data: { removedAt: new Date(), comment: 'Ünïcode “quotes” 🎁' } });
  await test.db.passkey.create({
    data: { id: 'pk', userId: 'user-dad', publicKey: 'k', credentialID: 'c', counter: 3, deviceType: 'multiDevice', backedUp: true },
  });
  const now = new Date();
  const later = new Date(Date.now() + 1e8);
  await test.db.session.create({ data: { id: 's', token: 'secret-session', userId: 'user-dad', expiresAt: later, createdAt: now, updatedAt: now } });
  await test.db.invite.create({ data: { userId: 'user-june', tokenHash: 'secret-invite', expiresAt: later } });
  await test.db.verification.create({ data: { id: 'v', identifier: 'secret-challenge', value: 'x', expiresAt: later, createdAt: now, updatedAt: now } });
});
afterEach(async () => {
  await test.close();
  await Promise.all(others.splice(0).map((other) => other.close()));
});

const context = (target = test) => ({ db: target.db, databasePath: target.path });
const copiesDirectory = (target = test) => path.join(path.dirname(target.path), 'backups');

async function download(target = test): Promise<Buffer> {
  const result = await createBackup(context(target), dad, passphrase);
  if (!result.success) throw new Error(result.error);
  return result.file;
}
const fromFile = (file: Buffer, words = passphrase): BackupSource => ({ kind: 'file', file, passphrase: words });

/** Every row in every table, except the ones a backup leaves out. */
function dump(databasePath: string, { without = [] as string[] } = {}): Record<string, unknown[]> {
  const db = new Database(databasePath, { readonly: true });
  const tables = db.prepare<[], { name: string }>(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`).all();
  const rows = tables
    .filter(({ name }) => !['Session', 'Invite', 'Verification', '_migrations', ...without].includes(name))
    .map(({ name }) => [name, db.prepare(`SELECT * FROM "${name}" ORDER BY 1, 2`).all()] as const);
  db.close();
  return Object.fromEntries(rows);
}

describe('the round trip', () => {
  it('brings everything back in a brand new app, except sign-ins and unused links', async () => {
    const file = await download();
    const fresh = openTestDatabase();
    others.push(fresh);
    await fresh.db.user.create({ data: { id: 'user-dad', name: 'Someone', role: 'ADMIN' } });
    await fresh.db.session.create({
      data: { id: 'x', token: 't', userId: 'user-dad', expiresAt: new Date(), createdAt: new Date(), updatedAt: new Date() },
    });

    expect(await restoreBackup(context(fresh), dad, fromFile(file))).toEqual({ success: true });
    expect(dump(fresh.path, { without: ['AuditEntry'] })).toEqual(dump(test.path, { without: ['AuditEntry'] }));
    expect(dump(fresh.path)['Purchase']).toMatchObject([{ itemId: 'nora-mug', buyerId: 'user-theo', pricePaidCents: 4321 }]);
    expect(dump(fresh.path)['CashGift']).toMatchObject([{ recipientId: 'user-nora', giverId: 'user-theo', amountCents: 6000, note: 'Salon' }]);
    // The app's open connection sees the new data without a restart.
    expect(await fresh.db.user.count()).toBe(4);
    expect(await fresh.db.session.count()).toBe(0);
    expect(await fresh.db.invite.count()).toBe(0);
    expect(await fresh.db.auditEntry.findMany({ orderBy: { createdAt: 'desc' }, take: 1 })).toMatchObject([
      { action: 'BACKUP_RESTORED', actorId: 'user-dad' },
    ]);
  });

  it('goes back in time, and can be undone with the copy it makes first', async () => {
    const file = await download();
    await test.db.user.update({ where: { id: 'user-nora' }, data: { name: 'Nora B' } });
    await test.db.purchase.deleteMany();
    const beforeRestore = dump(test.path, { without: ['AuditEntry'] });

    await restoreBackup(context(), dad, fromFile(file));
    expect(await test.db.purchase.count()).toBe(1);
    expect(await test.db.user.findUnique({ where: { id: 'user-nora' } })).toMatchObject({ name: 'Nora' });

    const [copy] = await listCopies(context(), dad);
    expect(copy).toMatchObject({ kind: 'before-restore' });
    expect(await restoreBackup(context(), dad, { kind: 'copy', name: copy?.name ?? '' })).toEqual({ success: true });
    expect(dump(test.path, { without: ['AuditEntry'] })).toEqual(beforeRestore);
  });

  it('keeps sign-in secrets out of the backup itself', async () => {
    await download();
    keepNightlyCopy(test.path);
    const [name] = readdirSync(copiesDirectory());
    const bytes = readFileSync(path.join(copiesDirectory(), name ?? '')).toString('latin1');
    expect(bytes).toContain('Gift nora-mug');
    expect(bytes).not.toMatch(/secret-session|secret-invite|secret-challenge/);
  });

  const migrations = path.join(process.cwd(), 'prisma', 'migrations');
  const versions = readdirSync(migrations).filter((name) => /^\d/.test(name)).sort();

  it.each(versions.slice(0, -1))('accepts a backup from when %s was the latest database change', async (latest) => {
    const applied = versions.slice(0, versions.indexOf(latest) + 1);
    const earlier = path.join(path.dirname(test.path), 'earlier');
    for (const name of applied) cpSync(path.join(migrations, name), path.join(earlier, name), { recursive: true });
    const oldPath = path.join(path.dirname(test.path), 'old.db');
    expect(migrate(oldPath, earlier)).toEqual(applied);
    const db = new Database(oldPath);
    db.prepare(`INSERT INTO "User" ("id", "name", "role", "updatedAt") VALUES ('old', 'Old', 'ADMIN', '2026-01-01T00:00:00.000+00:00')`).run();
    db.pragma('journal_mode = DELETE');
    db.close();

    const source = fromFile(await encryptBackup(readFileSync(oldPath), passphrase));
    expect(await checkBackup(context(), dad, source)).toMatchObject({
      success: true,
      summary: { people: 1, events: 0, youCanSignIn: false },
    });
    expect(await restoreBackup(context(), dad, source)).toEqual({ success: true });
    expect(await test.db.user.findMany()).toMatchObject([{ id: 'old', name: 'Old' }]);
  });
});

describe('checking a backup first', () => {
  it('says what is in it, without hinting at purchases, and changes nothing', async () => {
    const file = await download();
    const before = dump(test.path);
    const result = await checkBackup(context(), dad, fromFile(file));
    expect(result).toEqual({
      success: true,
      summary: { madeAt: expect.any(String), people: 4, events: 2, youCanSignIn: true },
    });
    expect(dump(test.path)).toEqual(before);
  });

  it('warns when the admin would not be able to sign in afterwards', async () => {
    await test.db.passkey.deleteMany();
    expect(await checkBackup(context(), dad, fromFile(await download()))).toMatchObject({ summary: { youCanSignIn: false } });
  });
});

describe('refusals', () => {
  async function databaseWith(change: (db: Database.Database) => void): Promise<Buffer> {
    const file = path.join(path.dirname(test.path), 'altered.db');
    new Database(test.path).exec(`VACUUM INTO '${file}'`).close();
    const db = new Database(file);
    db.pragma('foreign_keys = OFF');
    change(db);
    db.close();
    const contents = readFileSync(file);
    return encryptBackup(contents, passphrase);
  }

  it.each([
    ['a wrong passphrase', async () => fromFile(await download(), 'not the passphrase')],
    ['a random file', async () => fromFile(Buffer.from('hello'))],
    ['something that is not a database', async () => fromFile(await encryptBackup(Buffer.from('hello'), passphrase))],
    ['an empty database', async () => fromFile(await encryptBackup(new Database(':memory:').serialize(), passphrase))],
    ['a hidden trigger', async () => fromFile(await databaseWith((db) => db.exec(`CREATE TRIGGER t AFTER INSERT ON "User" BEGIN DELETE FROM "Item"; END`)))],
    ['an extra table', async () => fromFile(await databaseWith((db) => db.exec('CREATE TABLE extra (x)')))],
    ['a database from a newer app', async () => fromFile(await databaseWith((db) => db.exec(`INSERT INTO "_migrations" VALUES ('99999999999999_new', 'x', 'x')`)))],
    ['broken links between rows', async () => fromFile(await databaseWith((db) => db.exec(`DELETE FROM "User" WHERE "id" = 'user-theo'`)))],
    ['nobody left in charge', async () => fromFile(await databaseWith((db) => db.exec(`UPDATE "User" SET "role" = 'MEMBER'`)))],
    ['an unknown copy', async () => ({ kind: 'copy', name: 'nightly-2020-01-01.db' }) as const],
    ['a path instead of a copy', async () => ({ kind: 'copy', name: '../test.db' }) as const],
  ])('refuses %s and changes nothing', async (_what, makeSource) => {
    const source = await makeSource();
    const before = dump(test.path);
    expect(await checkBackup(context(), dad, source)).toMatchObject({ success: false, error: expect.any(String) });
    expect(await restoreBackup(context(), dad, source)).toMatchObject({ success: false, error: expect.any(String) });
    expect(dump(test.path)).toEqual(before);
    expect(await test.db.session.count()).toBe(1);
    // Nothing readable is left behind.
    const left = existsSync(copiesDirectory()) ? readdirSync(copiesDirectory()) : [];
    expect(left).toEqual([]);
  });

  it('is only for active admins who signed in recently', async () => {
    const file = await download();
    const attempts = (viewer: Viewer) => [
      () => createBackup(context(), viewer, passphrase),
      () => checkBackup(context(), viewer, fromFile(file)),
      () => restoreBackup(context(), viewer, fromFile(file)),
    ];
    for (const attempt of attempts({ ...dad, signedInRecently: false })) {
      expect(await attempt()).toMatchObject({ success: false, code: 'SIGN_IN_AGAIN' });
    }
    const nora = { ...dad, id: 'user-nora' };
    for (const attempt of [...attempts(nora), () => listCopies(context(), nora)]) {
      await expect(attempt()).rejects.toThrow('Not found');
    }
    expect(await test.db.session.count()).toBe(1);
  });

  it('waits for a change in progress instead of failing', async () => {
    const file = await download();
    // Another program, such as admin-link.mjs, is halfway through a change.
    const other = new Database(test.path);
    other.exec('BEGIN IMMEDIATE');
    other.exec(`UPDATE "User" SET "name" = 'Late change' WHERE "id" = 'user-nora'`);
    let finished = false;
    const restored = restoreBackup(context(), dad, fromFile(file)).finally(() => (finished = true));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(finished).toBe(false);
    other.exec('COMMIT');
    other.close();
    expect(await restored).toEqual({ success: true });
    expect(await test.db.user.findUnique({ where: { id: 'user-nora' } })).toMatchObject({ name: 'Nora' });

    // The change that landed during the wait is in the copy, so nothing is lost for good.
    const [copy] = await listCopies(context(), dad);
    await restoreBackup(context(), dad, { kind: 'copy', name: copy?.name ?? '' });
    expect(await test.db.user.findUnique({ where: { id: 'user-nora' } })).toMatchObject({ name: 'Late change' });
  });
});

describe('nightly copies', () => {
  const copy = (name: string) => path.join(copiesDirectory(), name);
  const day = (n: number) => new Date(Date.UTC(2027, 0, n, 5));

  it('makes one a day, private to the app, and keeps the last fourteen', () => {
    for (let n = 1; n <= 20; n += 1) {
      expect(keepNightlyCopy(test.path, day(n))).toBe(true);
      expect(keepNightlyCopy(test.path, day(n))).toBe(false);
    }
    const names = readdirSync(copiesDirectory()).sort();
    expect(names).toHaveLength(14);
    expect(names[0]).toBe('nightly-2027-01-07.db');
    expect(names.at(-1)).toBe('nightly-2027-01-20.db');
    expect(statSync(copy('nightly-2027-01-20.db')).mode & 0o777).toBe(0o600);
    expect(statSync(copiesDirectory()).mode & 0o777).toBe(0o700);
  });

  it('waits until there is someone in the app', () => {
    const empty = openTestDatabase();
    others.push(empty);
    expect(keepNightlyCopy(empty.path, day(1))).toBe(false);
    expect(readdirSync(copiesDirectory(empty))).toEqual([]);
  });

  it('can be restored, and newest come first', async () => {
    keepNightlyCopy(test.path, day(1));
    keepNightlyCopy(test.path, day(2));
    await test.db.purchase.deleteMany();
    const copies = await listCopies(context(), dad);
    expect(copies.map(({ name }) => name)).toEqual(['nightly-2027-01-02.db', 'nightly-2027-01-01.db']);
    await restoreBackup(context(), dad, { kind: 'copy', name: 'nightly-2027-01-01.db' });
    expect(await test.db.purchase.count()).toBe(1);
  });

  it('clears leftovers from a crash, but never other files', () => {
    mkdirSync(copy('restoring-abc'), { recursive: true });
    writeFileSync(copy('nightly-2026-12-31.db.partial'), 'x');
    copyFileSync(test.path, copy('my-own-copy.db'));
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    for (const name of ['restoring-abc', 'nightly-2026-12-31.db.partial']) utimesSync(copy(name), old, old);
    keepNightlyCopy(test.path, day(1));
    expect(readdirSync(copiesDirectory()).sort()).toEqual(['my-own-copy.db', 'nightly-2027-01-01.db']);
  });
});
