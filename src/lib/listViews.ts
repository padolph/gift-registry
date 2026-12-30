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

export type Purchase =
  | { status: 'available' }
  | { status: 'bought-by-someone-else' }
  | { status: 'bought-by-you'; pricePaidCents: number | null; notice: 'changed' | 'removed' | null };

export interface ShopperItem extends OwnerItem {
  purchase: Purchase;
}
