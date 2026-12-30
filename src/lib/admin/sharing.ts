import { randomUUID } from 'node:crypto';
import type { Viewer } from '@/lib/auth/account';
import { recordAudit } from '@/lib/auth/audit';
import type { Queryable } from '@/lib/database/database';
import { findPartner } from '@/lib/registry/access';
import { failure, type AdminFailure } from './result';

/** Explains why this person can't become someone's partner, or returns null if they can. */
export async function checkPartner(tx: Queryable, partnerId: string, forId?: string): Promise<AdminFailure | null> {
  const person = await tx.user.findFirst({ where: { id: partnerId, active: true } });
  if (!person || person.id === forId) {
    return failure('That person can’t be chosen. Reload the page and choose again.', 'partnerId');
  }
  if (person.spendingGroup) {
    return failure(`${person.name} already shares spending with someone else. End that first.`, 'partnerId');
  }
  return null;
}

export async function startSharing(tx: Queryable, viewer: Viewer, ids: [string, string]): Promise<void> {
  await tx.user.updateMany({ where: { id: { in: ids } }, data: { spendingGroup: randomUUID() } });
  for (const subjectId of ids) await recordAudit(tx, { action: 'SHARING_STARTED', actorId: viewer.id, subjectId });
}

/** Does nothing if this person shares with nobody. */
export async function endSharing(tx: Queryable, viewer: Viewer, id: string): Promise<void> {
  const partner = await findPartner(tx, id);
  if (!partner) return;
  const ids = [id, partner.id];
  await tx.user.updateMany({ where: { id: { in: ids } }, data: { spendingGroup: null } });
  for (const subjectId of ids) await recordAudit(tx, { action: 'SHARING_ENDED', actorId: viewer.id, subjectId });
}
