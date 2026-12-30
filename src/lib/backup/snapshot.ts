import { chmodSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from '@/lib/database/migrate';
import { BackupError } from './backupError';

/**
 * Never copied: anything that would let someone in. A restored backup must not bring
 * back a session or an old invite link.
 */
const LEFT_OUT = ['Session', 'Invite', 'Verification'];

/** Writes a complete copy of the live database to a new file, which only the app can read. */
export function takeSnapshot(databasePath: string, target: string): void {
  const live = new Database(databasePath, { fileMustExist: true });
  try {
    live.prepare('VACUUM INTO ?').run(target);
  } finally {
    live.close();
  }
  chmodSync(target, 0o600);
  const copy = new Database(target);
  try {
    copy.pragma('journal_mode = DELETE');
    for (const table of LEFT_OUT) copy.exec(`DELETE FROM "${table}"`);
    // Without this, deleted rows would still be readable in the file.
    copy.exec('VACUUM');
  } finally {
    copy.close();
  }
}

export function hasPeople(databasePath: string): boolean {
  const live = new Database(databasePath, { readonly: true, fileMustExist: true });
  try {
    return live.prepare('SELECT 1 FROM "User" LIMIT 1').get() !== undefined;
  } finally {
    live.close();
  }
}

export interface Contents {
  people: number;
  events: number;
  /** Active people with a passkey, who can sign in after a restore. */
  canSignIn: Set<string>;
}

/**
 * Brings a copy up to date and makes sure it's safe to use. It must be exactly what
 * this app would have made, because its contents replace everything.
 */
export function prepareCopy(copyPath: string, databasePath: string): Contents {
  try {
    const untrusted = new Database(copyPath);
    try {
      untrusted.pragma('trusted_schema = OFF');
      if (untrusted.pragma('integrity_check', { simple: true }) !== 'ok') throw new Error('Damaged');
    } finally {
      untrusted.close();
    }
  } catch {
    throw new BackupError('This backup is damaged and can’t be used.');
  }

  try {
    migrate(copyPath, path.join(process.cwd(), 'prisma', 'migrations'));
  } catch {
    throw new BackupError('This backup doesn’t fit this version of the app. Update the app and try again.');
  }

  const live = new Database(databasePath, { readonly: true, fileMustExist: true });
  const copy = new Database(copyPath, { readonly: true });
  try {
    if (describeSchema(live) !== describeSchema(copy) || (copy.pragma('foreign_key_check') as unknown[]).length > 0) {
      throw new BackupError('This backup is damaged and can’t be used.');
    }
    const count = (sql: string) => copy.prepare<[], number>(sql).pluck().get() ?? 0;
    if (count(`SELECT count(*) FROM "User" WHERE "role" = 'ADMIN' AND "active" = 1`) === 0) {
      throw new BackupError('This backup has no admin, so nobody could manage the app after restoring it.');
    }
    const canSignIn = copy
      .prepare<[], string>(`SELECT "id" FROM "User" WHERE "active" = 1 AND "id" IN (SELECT "userId" FROM "Passkey")`)
      .pluck()
      .all();
    return {
      people: count('SELECT count(*) FROM "User"'),
      events: count('SELECT count(*) FROM "Event"'),
      canSignIn: new Set(canSignIn),
    };
  } finally {
    live.close();
    copy.close();
  }
}

/** Everything the database is made of, including triggers and views, which this app never has. */
function describeSchema(db: Database.Database): string {
  const parts = db.prepare(`SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY type, name`).all();
  return JSON.stringify(parts);
}

/**
 * Replaces all data with a prepared copy, completely or not at all. The app's open
 * connection stays valid. Throws straight away if something else is writing.
 */
export function replaceData(databasePath: string, copyPath: string): void {
  const db = new Database(databasePath, { fileMustExist: true, timeout: 0 });
  try {
    db.prepare('ATTACH DATABASE ? AS restored').run(copyPath);
    // Tables are filled one at a time, so links between them are checked at the end.
    db.pragma('foreign_keys = OFF');
    db.transaction(() => {
      const tables = db
        .prepare<[], string>(`SELECT name FROM main.sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`)
        .pluck()
        .all();
      for (const table of tables) {
        db.exec(`DELETE FROM main."${table}"`);
        if (!LEFT_OUT.includes(table)) db.exec(`INSERT INTO main."${table}" SELECT * FROM restored."${table}"`);
      }
      const broken = db.pragma('foreign_key_check') as unknown[];
      if (broken.length > 0) throw new Error('The restored data has broken links');
    }).immediate();
  } finally {
    db.close();
  }
}
