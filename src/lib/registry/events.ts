import type { Queryable } from '@/lib/database/database';

/**
 * Permanently deletes an event with its lists, purchases and cash gifts. It returns nothing on
 * purpose, so the caller can't learn whether anything was bought or given. The caller must
 * check that this is allowed, and run it in a transaction.
 */
export async function eraseEvent(tx: Queryable, eventId: string): Promise<void> {
  await tx.purchase.deleteMany({ where: { item: { eventId } } });
  await tx.cashGift.deleteMany({ where: { eventId } });
  await tx.item.deleteMany({ where: { eventId } });
  // The audit log stays, but it can't point to an event that's gone.
  await tx.auditEntry.updateMany({ where: { eventId }, data: { eventId: null } });
  await tx.event.delete({ where: { id: eventId } });
}
