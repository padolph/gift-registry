'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireViewer } from '@/lib/auth';
import { cashGiftSchema, itemSchema, itemsSchema, priceSchema, type CashGiftInput, type ItemInput } from '@/lib/itemInput';
import { AccessError, registry, type ChangeResult } from '@/lib/registry';

const idSchema = z.string().min(1).max(100);
const idsSchema = z.array(idSchema).max(1000);

/** The arguments can be anything, because a browser can call these directly. */
export async function addItemAction(eventId: string, input: ItemInput): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.addItem(viewer.id, idSchema.parse(eventId), itemSchema.parse(input)));
}

export async function addItemsAction(eventId: string, inputs: ItemInput[]): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.addItems(viewer.id, idSchema.parse(eventId), itemsSchema.parse(inputs)));
}

export async function changeItemAction(itemId: string, input: ItemInput): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.changeItem(viewer.id, idSchema.parse(itemId), itemSchema.parse(input)));
}

export async function removeItemAction(itemId: string): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.removeItem(viewer.id, idSchema.parse(itemId)));
}

export async function reorderItemsAction(eventId: string, itemIds: string[]): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.reorderItems(viewer.id, idSchema.parse(eventId), idsSchema.parse(itemIds)));
}

export async function buyItemAction(itemId: string): Promise<ChangeResult> {
  const viewer = await requireViewer();
  const result = await finish(registry.buyItem(viewer.id, idSchema.parse(itemId)));
  // If someone else got there first, show that on the page too.
  revalidatePath('/', 'layout');
  return result;
}

export async function setPricePaidAction(itemId: string, cents: number | null): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.setPricePaid(viewer.id, idSchema.parse(itemId), priceSchema.parse(cents)));
}

export async function undoPurchaseAction(itemId: string): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.undoPurchase(viewer.id, idSchema.parse(itemId)));
}

export async function setCashGiftAction(eventId: string, recipientId: string, input: CashGiftInput): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(
    registry.setCashGift(viewer.id, idSchema.parse(eventId), idSchema.parse(recipientId), cashGiftSchema.parse(input)),
  );
}

export async function removeCashGiftAction(eventId: string, recipientId: string): Promise<ChangeResult> {
  const viewer = await requireViewer();
  return finish(registry.removeCashGift(viewer.id, idSchema.parse(eventId), idSchema.parse(recipientId)));
}

async function finish(change: Promise<ChangeResult>): Promise<ChangeResult> {
  try {
    const result = await change;
    if (result.success) revalidatePath('/', 'layout');
    return result;
  } catch (error) {
    if (!(error instanceof AccessError)) throw error;
    return { success: false, error: 'That isn’t there any more. Reload the page and try again.' };
  }
}
