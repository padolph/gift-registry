import { existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { hasPeople, takeSnapshot } from './snapshot';

/** Copies that the server keeps beside its database, for undoing mistakes. */
export interface ServerCopy {
  name: string;
  kind: 'nightly' | 'before-restore';
  /** ISO 8601. */
  madeAt: string;
}

const NAME = /^(nightly|before-restore)-\d[\dTZ-]+\.db$/;
const NIGHTS_KEPT = 14;
const RESTORES_KEPT = 5;
const WORKSPACE = 'restoring-';
const PARTIAL = '.partial';
const HOUR = 60 * 60 * 1000;

function openDirectory(databasePath: string): string {
  const directory = path.join(path.dirname(databasePath), 'backups');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  return directory;
}

/** Newest first. */
export function findCopies(databasePath: string): ServerCopy[] {
  const directory = openDirectory(databasePath);
  return readdirSync(directory)
    .flatMap((name): ServerCopy[] => {
      const kind = NAME.exec(name)?.[1] as ServerCopy['kind'] | undefined;
      return kind ? [{ name, kind, madeAt: statSync(path.join(directory, name)).mtime.toISOString() }] : [];
    })
    .sort((a, b) => dateIn(b).localeCompare(dateIn(a)));
}

const dateIn = ({ name, kind }: ServerCopy) => name.slice(kind.length);

/** The full path of a copy that exists, or null. The name may come from a browser. */
export function locateCopy(databasePath: string, name: string): string | null {
  const copy = findCopies(databasePath).find((candidate) => candidate.name === name);
  return copy ? path.join(openDirectory(databasePath), copy.name) : null;
}

function keepCopy(databasePath: string, kind: ServerCopy['kind'], date: string): void {
  const directory = openDirectory(databasePath);
  const target = path.join(directory, `${kind}-${date}.db`);
  const partial = `${target}${PARTIAL}`;
  rmSync(partial, { force: true });
  try {
    takeSnapshot(databasePath, partial);
    // A copy only gets its real name once it's complete.
    renameSync(partial, target);
  } finally {
    rmSync(partial, { force: true });
  }
  const extra = findCopies(databasePath)
    .filter((copy) => copy.kind === kind)
    .slice(kind === 'nightly' ? NIGHTS_KEPT : RESTORES_KEPT);
  for (const { name } of extra) rmSync(path.join(directory, name));
}

export function keepCopyBeforeRestore(databasePath: string, now = new Date()): void {
  keepCopy(databasePath, 'before-restore', now.toISOString().replace(/[:.]/g, '-'));
}

/** Makes today's copy if there isn't one yet. Returns whether it made one. */
export function keepNightlyCopy(databasePath: string, now = new Date()): boolean {
  removeLeftovers(databasePath);
  const today = now.toISOString().slice(0, 10);
  if (existsSync(path.join(openDirectory(databasePath), `nightly-${today}.db`))) return false;
  // A copy of an app that nobody has set up yet couldn't be restored.
  if (!hasPeople(databasePath)) return false;
  keepCopy(databasePath, 'nightly', today);
  return true;
}

/** A crash can leave readable data behind. Anything older than an hour is no longer in use. */
function removeLeftovers(databasePath: string): void {
  const directory = openDirectory(databasePath);
  for (const name of readdirSync(directory)) {
    const file = path.join(directory, name);
    if (!name.startsWith(WORKSPACE) && !name.endsWith(PARTIAL)) continue;
    if (Date.now() - statSync(file).mtimeMs > HOUR) rmSync(file, { recursive: true, force: true });
  }
}

/** Runs some work with a private folder that is always deleted afterwards. */
export async function withWorkspace<T>(databasePath: string, work: (directory: string) => Promise<T>): Promise<T> {
  const directory = mkdtempSync(path.join(openDirectory(databasePath), WORKSPACE));
  try {
    return await work(directory);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
