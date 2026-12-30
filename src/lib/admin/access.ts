import type { Viewer } from '@/lib/auth/account';
import type { Database, Queryable } from '@/lib/database/database';
import { AccessError } from '@/lib/registry/access';
import type { AdminResult } from './result';

/** Asks the database, so someone who just lost the role can't act on an old page. */
export async function requireAdmin(tx: Queryable, viewer: Viewer): Promise<void> {
  const admin = await tx.user.findFirst({ where: { id: viewer.id, role: 'ADMIN', active: true }, select: { id: true } });
  if (!admin) throw new AccessError();
}

/** Runs a change as one unit: the admin check, the change and its audit entry all happen, or none do. */
export function asAdmin<T>(db: Database, viewer: Viewer, change: (tx: Queryable) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    await requireAdmin(tx, viewer);
    return change(tx);
  });
}

/** Like asAdmin, for changes to who can get in. A stolen session must not be enough. */
export function asRecentAdmin<T extends object>(
  db: Database,
  viewer: Viewer,
  change: (tx: Queryable) => Promise<AdminResult<T>>,
): Promise<AdminResult<T>> {
  return asAdmin(db, viewer, async (tx) => {
    if (!viewer.signedInRecently) {
      return { success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm it’s you to continue.' };
    }
    return change(tx);
  });
}
