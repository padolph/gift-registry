import type { Database } from '@/lib/database/database';
import { recordAudit } from './audit';

/** The signed-in person. */
export interface Viewer {
  id: string;
  name: string;
  isAdmin: boolean;
  sessionId: string;
  /** Sensitive changes need this to be true. */
  signedInRecently: boolean;
}

export interface PasskeySummary {
  id: string;
  name: string;
  addedOn: Date | null;
}

export type AccountResult = { success: true } | { success: false; error: string; code?: 'SIGN_IN_AGAIN' };

export async function listPasskeys(db: Database, viewer: Viewer): Promise<PasskeySummary[]> {
  const passkeys = await db.passkey.findMany({
    where: { userId: viewer.id },
    select: { id: true, name: true, createdAt: true },
    orderBy: { createdAt: 'asc' },
  });
  return passkeys.map(({ id, name, createdAt }) => ({ id, name: name ?? 'Passkey', addedOn: createdAt }));
}

/** Removes one of the viewer's passkeys. Whoever has that device is signed out too. */
export async function removePasskey(db: Database, viewer: Viewer, passkeyId: string): Promise<AccountResult> {
  if (!viewer.signedInRecently) {
    return { success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm it’s you, then try again.' };
  }
  // One statement, so two requests at once can't remove the last two passkeys.
  const removed = await db.$executeRaw`
    DELETE FROM "Passkey" WHERE "id" = ${passkeyId} AND "userId" = ${viewer.id}
    AND EXISTS (SELECT 1 FROM "Passkey" WHERE "userId" = ${viewer.id} AND "id" <> ${passkeyId})`;
  if (removed === 0) {
    return { success: false, error: 'That passkey can’t be removed. You need at least one to sign in.' };
  }
  await endOtherSessions(db, viewer);
  await recordAudit(db, { action: 'PASSKEY_REMOVED', actorId: viewer.id, subjectId: viewer.id });
  return { success: true };
}

export async function signOutOtherDevices(db: Database, viewer: Viewer): Promise<void> {
  await endOtherSessions(db, viewer);
  await recordAudit(db, { action: 'OTHER_DEVICES_SIGNED_OUT', actorId: viewer.id, subjectId: viewer.id });
}

async function endOtherSessions(db: Database, viewer: Viewer): Promise<void> {
  await db.session.deleteMany({ where: { userId: viewer.id, id: { not: viewer.sessionId } } });
}
