import type { Wrap } from './wraps';

/**
 * What each kind of viewer may receive. The two types are separate on purpose:
 * an owner's item has no purchase field, so passing one along by accident is a
 * type error.
 */
export interface OwnerItem {
  id: string;
  name: string;
  description: string;
  link: string | null;
  priceCents: number | null;
  comment: string | null;
}

/** Tells a buyer that the gift isn't quite what they bought any more. */
export type PurchaseNotice = 'changed' | 'removed' | null;

export type Purchase =
  | { status: 'available' }
  | { status: 'bought-by-someone-else' }
  | { status: 'bought-by-you'; pricePaidCents: number | null; notice: PurchaseNotice };

export interface ShopperItem extends OwnerItem {
  purchase: Purchase;
}

export interface EventSummary {
  id: string;
  name: string;
  /** A calendar date, YYYY-MM-DD. */
  date: string;
  wrap: Wrap;
  archived: boolean;
}

export interface EventListing extends EventSummary {
  /** Who has a list: everyone, or these people. */
  listOwners: 'everyone' | string[];
}

export interface EventDetail {
  event: EventSummary;
  /** Null when the viewer has no list in this event. */
  myList: { itemCount: number } | null;
  /** Never includes the viewer, so they can't see a bought count for themselves. */
  people: { id: string; name: string; itemCount: number; boughtCount: number }[];
}

export type ListView =
  | { kind: 'owner'; event: EventSummary; items: OwnerItem[] }
  | {
      kind: 'shopper';
      event: EventSummary;
      owner: { id: string; name: string };
      items: ShopperItem[];
      /** What the viewer has paid for this person in this event. */
      spentCents: number;
    };

export interface ShoppingEvent {
  event: EventSummary;
  totalCents: number;
  people: {
    id: string;
    name: string;
    /** False if their list was taken away or their account is off, so it can't be opened. */
    hasList: boolean;
    totalCents: number;
    gifts: { itemId: string; name: string; pricePaidCents: number | null; notice: PurchaseNotice }[];
  }[];
}
