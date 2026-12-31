import type { CashGiftInput } from '@/lib/itemInput';
import type { Database } from '@/lib/database/database';
import { AccessError, hasOpenList, requireActiveUser, requireEvent } from './access';
import { ARCHIVED, type ChangeResult } from './result';

/**
 * Money, or a promise to pay for something, that never appears on the person's own
 * list. Someone who tries any of this on themselves is refused before cash gifts are
 * looked at, so the answer can't tell them whether they're getting one.
 */

/** Adds the viewer's cash gift for someone, or replaces the one they already recorded. */
export function setCashGift(
  db: Database,
  viewerId: string,
  eventId: string,
  recipientId: string,
  { amountCents, note }: CashGiftInput,
): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    await requireActiveUser(tx, viewerId);
    if (recipientId === viewerId) throw new AccessError();
    const event = await requireEvent(tx, eventId);
    if (!(await hasOpenList(tx, event, recipientId))) throw new AccessError();
    if (event.archivedAt) return ARCHIVED;
    const key = { eventId, recipientId, giverId: viewerId };
    await tx.cashGift.upsert({
      where: { eventId_recipientId_giverId: key },
      create: { ...key, amountCents, note },
      update: { amountCents, note },
    });
    return { success: true };
  });
}

export function removeCashGift(
  db: Database,
  viewerId: string,
  eventId: string,
  recipientId: string,
): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    await requireActiveUser(tx, viewerId);
    if (recipientId === viewerId) throw new AccessError();
    const event = await requireEvent(tx, eventId);
    if (event.archivedAt) return ARCHIVED;
    const { count } = await tx.cashGift.deleteMany({ where: { eventId, recipientId, giverId: viewerId } });
    if (count === 0) throw new AccessError();
    return { success: true };
  });
}
