import { Prisma } from '@/generated/prisma/client';
import type { Database, Queryable } from '@/lib/database/database';
import { AccessError, listOwnersOf, requireActiveUser } from './access';
import { ARCHIVED, type ChangeResult } from './result';

/**
 * Marking other people's gifts as bought. An owner who tries any of this on their
 * own gift must get the same answer whether or not it was bought, so their own
 * gifts are ruled out before purchases are looked at.
 */

/** Finds someone else's gift, or fails as if it didn't exist. */
async function requireGift(tx: Queryable, viewerId: string, itemId: string) {
  await requireActiveUser(tx, viewerId);
  const item = await tx.item.findFirst({
    where: { id: itemId, ownerId: { not: viewerId } },
    include: { event: true },
  });
  if (!item) throw new AccessError();
  return item;
}

export async function buyItem(db: Database, viewerId: string, itemId: string): Promise<ChangeResult> {
  try {
    return await db.$transaction(async (tx) => {
      const item = await requireGift(tx, viewerId, itemId);
      const listIsOpen = await tx.user.count({ where: { AND: [{ id: item.ownerId }, listOwnersOf(item.event)] } });
      if (item.removedAt || !listIsOpen) throw new AccessError();
      if (item.event.archivedAt) return ARCHIVED;
      await tx.purchase.create({ data: { itemId, buyerId: viewerId, itemRevision: item.revision } });
      return { success: true };
    });
  } catch (error) {
    // The database allows one purchase per item, however many people tap at once.
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
    const isMine = await db.purchase.count({ where: { itemId, buyerId: viewerId } });
    return isMine ? { success: true } : { success: false, error: 'Someone else already bought this one.' };
  }
}

/** Still works after the owner removes the gift, because the buyer keeps seeing it. */
export function setPricePaid(
  db: Database,
  viewerId: string,
  itemId: string,
  pricePaidCents: number | null,
): Promise<ChangeResult> {
  return changePurchase(db, viewerId, itemId, (tx, mine) =>
    tx.purchase.updateMany({ where: mine, data: { pricePaidCents } }),
  );
}

export function undoPurchase(db: Database, viewerId: string, itemId: string): Promise<ChangeResult> {
  return changePurchase(db, viewerId, itemId, (tx, mine) => tx.purchase.deleteMany({ where: mine }));
}

function changePurchase(
  db: Database,
  viewerId: string,
  itemId: string,
  change: (tx: Queryable, mine: { itemId: string; buyerId: string }) => Promise<{ count: number }>,
): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    const { event } = await requireGift(tx, viewerId, itemId);
    if (event.archivedAt) return ARCHIVED;
    const { count } = await change(tx, { itemId, buyerId: viewerId });
    if (count === 0) throw new AccessError();
    return { success: true };
  });
}
