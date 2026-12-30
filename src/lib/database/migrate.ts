import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

interface Migration {
  name: string;
  sql: string;
  checksum: string;
}

function readMigrations(directory: string): Migration[] {
  const migrations = readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(path.join(directory, entry.name, 'migration.sql')))
    .map(({ name }) => {
      const sql = readFileSync(path.join(directory, name, 'migration.sql'), 'utf8');
      return { name, sql, checksum: createHash('sha256').update(sql).digest('hex') };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  if (migrations.length === 0) throw new Error(`No migrations found in ${directory}`);
  return migrations;
}

/**
 * Brings the database file up to date and returns the names of the migrations it
 * applied. Each one either succeeds completely or changes nothing.
 */
export function migrate(databasePath: string, migrationsDirectory: string): string[] {
  const migrations = readMigrations(migrationsDirectory);
  const db = new Database(databasePath);
  try {
    db.pragma('journal_mode = WAL');
    db.exec(`CREATE TABLE IF NOT EXISTS "_migrations" (
      "name" TEXT NOT NULL PRIMARY KEY,
      "checksum" TEXT NOT NULL,
      "appliedAt" TEXT NOT NULL
    )`);
    const applied = new Map(
      db
        .prepare<[], { name: string; checksum: string }>('SELECT "name", "checksum" FROM "_migrations"')
        .all()
        .map(({ name, checksum }) => [name, checksum]),
    );

    const known = new Set(migrations.map(({ name }) => name));
    for (const name of applied.keys()) {
      if (!known.has(name)) {
        throw new Error(`The database has migration ${name}, which came from a newer version of the app. Update the app.`);
      }
    }

    const pending = migrations.filter(({ name, checksum }) => {
      const appliedChecksum = applied.get(name);
      if (appliedChecksum !== undefined && appliedChecksum !== checksum) {
        throw new Error(`Migration ${name} was changed after it was applied`);
      }
      return appliedChecksum === undefined;
    });
    for (const migration of pending) apply(db, migration);
    return pending.map(({ name }) => name);
  } finally {
    db.close();
  }
}

function apply(db: Database.Database, { name, sql, checksum }: Migration): void {
  // Rebuilding a table needs these checks off, and SQLite can only change the
  // setting outside a transaction. Links are verified before committing instead.
  db.pragma('foreign_keys = OFF');
  try {
    db.transaction(() => {
      db.exec(sql);
      const broken = db.pragma('foreign_key_check') as unknown[];
      if (broken.length > 0) throw new Error(`${broken.length} rows point to something that doesn't exist`);
      db.prepare('INSERT INTO "_migrations" VALUES (?, ?, ?)').run(name, checksum, new Date().toISOString());
    }).immediate();
  } catch (error) {
    throw new Error(`Migration ${name} failed. Nothing was changed.`, { cause: error });
  } finally {
    db.pragma('foreign_keys = ON');
  }
}
