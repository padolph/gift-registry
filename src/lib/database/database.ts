import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient, type Prisma } from '@/generated/prisma/client';
import { migrate } from './migrate';

export type Database = PrismaClient;

/** The database, or a transaction in progress. */
export type Queryable = Prisma.TransactionClient;

interface OpenOptions {
  /** Receives the text of each query, without its values. */
  onQuery?: (sql: string) => void;
}

/** Opens a database file, creating or updating it first. */
export function openDatabase(databasePath: string, { onQuery }: OpenOptions = {}): Database {
  mkdirSync(path.dirname(databasePath), { recursive: true });
  migrate(databasePath, path.join(process.cwd(), 'prisma', 'migrations'));

  const adapter = new PrismaBetterSqlite3({ url: `file:${databasePath}` });
  if (!onQuery) return new PrismaClient({ adapter });

  const client = new PrismaClient({ adapter, log: [{ emit: 'event', level: 'query' }] });
  client.$on('query', ({ query }) => onQuery(query));
  return client;
}

/** Where the app keeps its database. Its folder also holds other private data. */
export function getDatabasePath(): string {
  return process.env.DATABASE_PATH ?? path.join('local-data', 'gift-registry.db');
}

const shared = globalThis as typeof globalThis & { registryDatabase?: Database };

/** The app's one database connection, kept across reloads during development. */
export function getDatabase(): Database {
  shared.registryDatabase ??= openDatabase(getDatabasePath());
  return shared.registryDatabase;
}
