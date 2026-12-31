import { getDatabase } from '@/lib/database/database';
import type { CashGiftInput, ItemInput } from '@/lib/itemInput';
import * as cash from './cash';
import * as lists from './lists';
import * as purchases from './purchases';
import * as reads from './reads';

/**
 * The only way pages and actions reach the database. The linter blocks every
 * other route. Pass the signed-in user's ID as the viewer, never one from a
 * form or an address.
 */
export const registry = {
  listEvents: (viewerId: string) => reads.listEvents(getDatabase(), viewerId),
  getEvent: (viewerId: string, eventId: string) => reads.getEvent(getDatabase(), viewerId, eventId),
  getList: (viewerId: string, eventId: string, ownerId: string) =>
    reads.getList(getDatabase(), viewerId, eventId, ownerId),
  getShopping: (viewerId: string) => reads.getShopping(getDatabase(), viewerId),
  getPartner: (viewerId: string) => reads.getPartner(getDatabase(), viewerId),

  addItem: (viewerId: string, eventId: string, input: ItemInput) =>
    lists.addItem(getDatabase(), viewerId, eventId, input),
  addItems: (viewerId: string, eventId: string, inputs: ItemInput[]) =>
    lists.addItems(getDatabase(), viewerId, eventId, inputs),
  changeItem: (viewerId: string, itemId: string, input: ItemInput) =>
    lists.changeItem(getDatabase(), viewerId, itemId, input),
  removeItem: (viewerId: string, itemId: string) => lists.removeItem(getDatabase(), viewerId, itemId),
  reorderItems: (viewerId: string, eventId: string, itemIds: string[]) =>
    lists.reorderItems(getDatabase(), viewerId, eventId, itemIds),

  buyItem: (viewerId: string, itemId: string) => purchases.buyItem(getDatabase(), viewerId, itemId),
  setPricePaid: (viewerId: string, itemId: string, cents: number | null) =>
    purchases.setPricePaid(getDatabase(), viewerId, itemId, cents),
  undoPurchase: (viewerId: string, itemId: string) => purchases.undoPurchase(getDatabase(), viewerId, itemId),

  setCashGift: (viewerId: string, eventId: string, recipientId: string, input: CashGiftInput) =>
    cash.setCashGift(getDatabase(), viewerId, eventId, recipientId, input),
  removeCashGift: (viewerId: string, eventId: string, recipientId: string) =>
    cash.removeCashGift(getDatabase(), viewerId, eventId, recipientId),
};

/** Opens the database, applying any new migrations, and confirms that it answers. */
export async function checkDatabase(): Promise<void> {
  await getDatabase().$queryRaw`SELECT 1`;
}

export { AccessError } from './access';
export type { ChangeResult } from './result';
