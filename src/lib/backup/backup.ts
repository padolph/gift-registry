import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { asRecentAdmin, requireAdmin } from '@/lib/admin/access';
import { failure, type AdminFailure, type AdminResult } from '@/lib/admin/result';
import type { Viewer } from '@/lib/auth/account';
import { recordAudit } from '@/lib/auth/audit';
import type { Database } from '@/lib/database/database';
import { BackupError } from './backupError';
import { findCopies, keepCopyBeforeRestore, locateCopy, withWorkspace, type ServerCopy } from './copies';
import { decryptBackup, encryptBackup } from './encryptedFile';
import { prepareCopy, replaceData, takeSnapshot, type Contents } from './snapshot';

export interface BackupContext {
  db: Database;
  databasePath: string;
}

export type BackupSource = { kind: 'file'; file: Buffer; passphrase: string } | { kind: 'copy'; name: string };

/** What an admin sees before restoring. It must not say anything about purchases. */
export interface BackupSummary {
  /** ISO 8601. */
  madeAt: string;
  people: number;
  events: number;
  /** False if this admin would need a new link from the server to get back in. */
  youCanSignIn: boolean;
}

const WAIT_MS = 100;
const MAX_WAITS = 50;

/** One at a time, because each needs a lot of memory. */
let busy = false;

async function whenAllowed<T extends object>(
  { db }: BackupContext,
  viewer: Viewer,
  work: () => Promise<AdminResult<T>>,
): Promise<AdminResult<T>> {
  const allowed: AdminResult = await asRecentAdmin(db, viewer, () => Promise.resolve({ success: true as const }));
  if (!allowed.success) return allowed;
  if (busy) return failure('Another backup or restore is running. Try again in a moment.');
  busy = true;
  try {
    return await work();
  } catch (error) {
    if (error instanceof BackupError) return failure(error.message);
    throw error;
  } finally {
    busy = false;
  }
}

/** Puts everything in one encrypted file. */
export function createBackup(
  context: BackupContext,
  viewer: Viewer,
  passphrase: string,
): Promise<AdminResult<{ file: Buffer }>> {
  return whenAllowed(context, viewer, async () => {
    const file = await withWorkspace(context.databasePath, (directory) => {
      const snapshot = path.join(directory, 'snapshot.db');
      takeSnapshot(context.databasePath, snapshot);
      return encryptBackup(readFileSync(snapshot), passphrase);
    });
    await recordAudit(context.db, { action: 'BACKUP_DOWNLOADED', actorId: viewer.id });
    return { success: true, file };
  });
}

/** Opens a backup in the workspace and makes sure it could be restored. */
async function openSource({ databasePath }: BackupContext, source: BackupSource, directory: string) {
  const opened = path.join(directory, 'restored.db');
  let madeAt: string;
  if (source.kind === 'file') {
    const { contents, madeAt: date } = await decryptBackup(source.file, source.passphrase);
    writeFileSync(opened, contents, { mode: 0o600 });
    madeAt = date.toISOString();
  } else {
    const copy = locateCopy(databasePath, source.name);
    if (!copy) throw new BackupError('That copy isn’t there any more. Reload the page.');
    copyFileSync(copy, opened);
    madeAt = findCopies(databasePath).find(({ name }) => name === source.name)?.madeAt ?? '';
  }
  return { opened, madeAt, contents: prepareCopy(opened, databasePath) };
}

/** Says what a backup holds. Changes nothing. */
export function checkBackup(
  context: BackupContext,
  viewer: Viewer,
  source: BackupSource,
): Promise<AdminResult<{ summary: BackupSummary }>> {
  return whenAllowed(context, viewer, () =>
    withWorkspace(context.databasePath, async (directory) => {
      const { madeAt, contents } = await openSource(context, source, directory);
      return { success: true, summary: summarize(madeAt, contents, viewer) };
    }),
  );
}

function summarize(madeAt: string, { people, events, canSignIn }: Contents, viewer: Viewer): BackupSummary {
  return { madeAt, people, events, youCanSignIn: canSignIn.has(viewer.id) };
}

/** Replaces everything and signs everyone out. Keeps a copy of the current data first. */
export function restoreBackup(
  context: BackupContext,
  viewer: Viewer,
  source: BackupSource,
): Promise<AdminResult> {
  return whenAllowed(context, viewer, () =>
    withWorkspace(context.databasePath, async (directory): Promise<AdminResult> => {
      const { opened } = await openSource(context, source, directory);
      const problem = await replaceWhenQuiet(context.databasePath, opened);
      if (problem) return problem;
      // The admin might not exist in the restored data.
      const actor = await context.db.user.findUnique({ where: { id: viewer.id }, select: { id: true } });
      await recordAudit(context.db, { action: 'BACKUP_RESTORED', actorId: actor?.id });
      return { success: true };
    }),
  );
}

/** Another change may be halfway through. Waiting has to let go of the thread, or it could never finish. */
async function replaceWhenQuiet(databasePath: string, opened: string): Promise<AdminFailure | null> {
  const startedAt = new Date();
  for (let waits = 0; waits < MAX_WAITS; waits += 1) {
    try {
      // Taken again each time, so it includes whatever finished while waiting.
      keepCopyBeforeRestore(databasePath, startedAt);
      replaceData(databasePath, opened);
      return null;
    } catch (error) {
      if (!String((error as { code?: unknown }).code).startsWith('SQLITE_BUSY')) throw error;
      await sleep(WAIT_MS);
    }
  }
  return failure('The app is too busy to restore right now. Try again in a moment.');
}

export async function listCopies({ db, databasePath }: BackupContext, viewer: Viewer): Promise<ServerCopy[]> {
  await requireAdmin(db, viewer);
  return findCopies(databasePath);
}
