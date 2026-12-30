import type { Viewer } from '@/lib/auth/account';
import { getDatabase, getDatabasePath } from '@/lib/database/database';
import { checkBackup, createBackup, listCopies, restoreBackup, type BackupSource } from './backup';
import { keepNightlyCopy } from './copies';

const context = () => ({ db: getDatabase(), databasePath: getDatabasePath() });

/** Everything here checks again that the viewer is an active admin who signed in recently. */
export const backup = {
  create: (viewer: Viewer, passphrase: string) => createBackup(context(), viewer, passphrase),
  check: (viewer: Viewer, source: BackupSource) => checkBackup(context(), viewer, source),
  restore: (viewer: Viewer, source: BackupSource) => restoreBackup(context(), viewer, source),
  listCopies: (viewer: Viewer) => listCopies(context(), viewer),
};

const HOUR = 60 * 60 * 1000;

/** Makes a copy each day. Checks every hour, so a restart or a missed night doesn't matter. */
export function startNightlyCopies(): void {
  const keep = () => {
    try {
      keepNightlyCopy(getDatabasePath());
    } catch (error) {
      console.error('Could not make the nightly copy.', error);
    }
  };
  keep();
  setInterval(keep, HOUR).unref();
}

export type { BackupSource, BackupSummary } from './backup';
export type { ServerCopy } from './copies';
