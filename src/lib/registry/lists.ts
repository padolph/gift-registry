import type { Database, Queryable } from '@/lib/database/database';
import type { ItemInput } from '@/lib/itemInput';
import { AccessError, listOwnersOf, requireEvent } from './access';
import { ARCHIVED, type ChangeResult } from './result';

export type { ItemInput } from '@/lib/itemInput';

/**
 * Changes that owners make to their own lists. Nothing here may look at purchases,
 * and a bought item must behave exactly like any other. See the visibility rules in
 * .ai/app-specification.md.
 */

const MAX_ITEMS = 200;

/** Returns the event if this person has a list in it. */
async function requireOwnList(tx: Queryable, ownerId: string, eventId: string) {
  const event = await requireEvent(tx, eventId);
  const owner = await tx.user.findFirst({ where: { AND: [{ id: ownerId }, listOwnersOf(event)] }, select: { id: true } });
  if (!owner) throw new AccessError();
  return event;
}

/** Returns the item and its event if it's on this person's list. */
async function requireOwnItem(tx: Queryable, ownerId: string, itemId: string) {
  const item = await tx.item.findFirst({ where: { id: itemId, ownerId, removedAt: null } });
  if (!item) throw new AccessError();
  return { item, event: await requireOwnList(tx, ownerId, item.eventId) };
}

export function addItem(db: Database, ownerId: string, eventId: string, input: ItemInput): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    const event = await requireOwnList(tx, ownerId, eventId);
    if (event.archivedAt) return ARCHIVED;
    const count = await tx.item.count({ where: { eventId, ownerId, removedAt: null } });
    if (count >= MAX_ITEMS) return { success: false, error: `A list can have up to ${MAX_ITEMS} gifts.` };
    const last = await tx.item.aggregate({ where: { eventId, ownerId }, _max: { position: true } });
    await tx.item.create({ data: { ...input, eventId, ownerId, position: (last._max.position ?? 0) + 1 } });
    return { success: true };
  });
}

export function changeItem(db: Database, ownerId: string, itemId: string, input: ItemInput): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    const { item, event } = await requireOwnItem(tx, ownerId, itemId);
    if (event.archivedAt) return ARCHIVED;
    const { name, description, link, priceCents, comment } = input;
    const changed =
      name !== item.name ||
      description !== item.description ||
      link !== item.link ||
      priceCents !== item.priceCents ||
      comment !== item.comment;
    // A higher revision tells any buyer that the item changed, so only count real changes.
    if (changed) {
      await tx.item.update({
        where: { id: itemId },
        data: { name, description, link, priceCents, comment, revision: { increment: 1 } },
      });
    }
    return { success: true };
  });
}

/** Only ever marks the item as removed, so that a bought one is no different. */
export function removeItem(db: Database, ownerId: string, itemId: string): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    const { event } = await requireOwnItem(tx, ownerId, itemId);
    if (event.archivedAt) return ARCHIVED;
    await tx.item.update({ where: { id: itemId }, data: { removedAt: new Date() } });
    return { success: true };
  });
}

/** Puts the list in this order. The IDs must be exactly the items on it. */
export function reorderItems(db: Database, ownerId: string, eventId: string, itemIds: string[]): Promise<ChangeResult> {
  return db.$transaction(async (tx) => {
    const event = await requireOwnList(tx, ownerId, eventId);
    if (event.archivedAt) return ARCHIVED;
    const items = await tx.item.findMany({ where: { eventId, ownerId, removedAt: null }, select: { id: true } });
    const wanted = new Set(itemIds);
    if (itemIds.length !== items.length || !items.every(({ id }) => wanted.has(id))) {
      return { success: false, error: 'Your list changed on another device. Reload the page and try again.' };
    }
    for (const [index, id] of itemIds.entries()) {
      await tx.item.update({ where: { id }, data: { position: index + 1 } });
    }
    return { success: true };
  });
}
