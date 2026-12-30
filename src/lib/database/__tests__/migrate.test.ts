import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from '../migrate';

let dir: string;
let databasePath: string;
let migrationsDir: string;

function addMigration(name: string, sql: string) {
  mkdirSync(path.join(migrationsDir, name), { recursive: true });
  writeFileSync(path.join(migrationsDir, name, 'migration.sql'), sql);
}

function query(sql: string): unknown[] {
  const db = new Database(databasePath, { readonly: true });
  try {
    return db.prepare(sql).all();
  } finally {
    db.close();
  }
}

const tables = () =>
  query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").map((row) => (row as { name: string }).name);

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'migrate-'));
  databasePath = path.join(dir, 'test.db');
  migrationsDir = path.join(dir, 'migrations');
  addMigration('001_first', 'CREATE TABLE "A" ("id" INTEGER PRIMARY KEY);');
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('migrate', () => {
  it('applies new migrations in order, once each', () => {
    expect(migrate(databasePath, migrationsDir)).toEqual(['001_first']);
    addMigration('002_second', 'ALTER TABLE "A" ADD COLUMN "name" TEXT;');
    expect(migrate(databasePath, migrationsDir)).toEqual(['002_second']);
    expect(migrate(databasePath, migrationsDir)).toEqual([]);
    expect(tables()).toEqual(['A', '_migrations']);
  });

  it('uses write-ahead logging', () => {
    migrate(databasePath, migrationsDir);
    expect(query('PRAGMA journal_mode')).toEqual([{ journal_mode: 'wal' }]);
  });

  it('leaves the database untouched when a migration fails', () => {
    migrate(databasePath, migrationsDir);
    addMigration('002_broken', 'CREATE TABLE "B" ("id" INTEGER); CREATE TABLE "A" ("id" INTEGER);');
    expect(() => migrate(databasePath, migrationsDir)).toThrow('Migration 002_broken failed');
    expect(tables()).toEqual(['A', '_migrations']);
  });

  it('rolls back a migration that would break links between tables', () => {
    migrate(databasePath, migrationsDir);
    addMigration(
      '002_orphan',
      'CREATE TABLE "B" ("a" INTEGER REFERENCES "A" ("id")); INSERT INTO "B" VALUES (99);',
    );
    expect(() => migrate(databasePath, migrationsDir)).toThrow('Migration 002_orphan failed');
    expect(tables()).toEqual(['A', '_migrations']);
  });

  it('refuses to run when an applied migration was edited', () => {
    migrate(databasePath, migrationsDir);
    addMigration('001_first', 'CREATE TABLE "A" ("id" TEXT);');
    expect(() => migrate(databasePath, migrationsDir)).toThrow('Migration 001_first was changed after it was applied');
  });

  it('refuses to run an older app against a newer database', () => {
    addMigration('002_second', 'CREATE TABLE "B" ("id" INTEGER);');
    migrate(databasePath, migrationsDir);
    rmSync(path.join(migrationsDir, '002_second'), { recursive: true });
    expect(() => migrate(databasePath, migrationsDir)).toThrow('newer version of the app');
  });

  it('fails clearly when there are no migrations to read', () => {
    expect(() => migrate(databasePath, path.join(dir, 'nowhere'))).toThrow();
    mkdirSync(path.join(dir, 'empty'));
    expect(() => migrate(databasePath, path.join(dir, 'empty'))).toThrow('No migrations found');
  });
});
