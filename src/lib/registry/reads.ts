import type { Event } from '@/generated/prisma/client';
import type { Database } from '@/lib/database/database';
import type {
  EventDetail,
  EventListing,
  EventSummary,
  ListView,
  Purchase,
  PurchaseNotice,
  Shopping,
} from '@/lib/listViews';
import { AccessError, findPartner, listOwnersOf, requireActiveUser, requireEvent } from './access';

/**
 * Everything the app reads about items and purchases comes from this file. Each
 * function returns only what the viewer may receive, so its result is safe to
 * send to their browser. See the visibility rules in .ai/app-specification.md.
 */

/** The fields everyone may see. Nothing here depends on whether an item was bought. */
const itemFields = {
  id: true,
  name: true,
  description: true,
  link: true,
  priceCents: true,
  comment: true,
} as const;

const itemOrder = [{ position: 'asc' }, { id: 'asc' }] as const;

function summarize({ id, name, date, wrap, archivedAt }: Event): EventSummary {
  return { id, name, date, wrap, archived: archivedAt !== null };
}

export async function listEvents(db: Database, viewerId: string): Promise<EventListing[]> {
  await requireActiveUser(db, viewerId);
  const events = await db.event.findMany({
    include: {
      listOwners: { where: { user: { active: true } }, select: { user: { select: { name: true } } } },
    },
    orderBy: [{ date: 'asc' }, { id: 'asc' }],
  });
  return events
    .map((event) => ({
      ...summarize(event),
      listOwners: event.everyoneHasList
        ? ('everyone' as const)
        : event.listOwners.map(({ user }) => user.name).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => Number(a.archived) - Number(b.archived));
}

export async function getEvent(db: Database, viewerId: string, eventId: string): Promise<EventDetail> {
  await requireActiveUser(db, viewerId);
  const event = await requireEvent(db, eventId);
  const owners = await db.user.findMany({
    where: listOwnersOf(event),
    select: { id: true, name: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });

  const visible = { eventId, removedAt: null };
  const others = await db.item.findMany({
    where: { ...visible, ownerId: { not: viewerId } },
    select: { ownerId: true, purchase: { select: { id: true } } },
  });

  return {
    event: summarize(event),
    myList: owners.some(({ id }) => id === viewerId)
      ? { itemCount: await db.item.count({ where: { ...visible, ownerId: viewerId } }) }
      : null,
    people: owners
      .filter(({ id }) => id !== viewerId)
      .map(({ id, name }) => {
        const items = others.filter((item) => item.ownerId === id);
        return { id, name, itemCount: items.length, boughtCount: items.filter((item) => item.purchase).length };
      }),
  };
}

export async function getList(db: Database, viewerId: string, eventId: string, ownerId: string): Promise<ListView> {
  await requireActiveUser(db, viewerId);
  const event = await requireEvent(db, eventId);
  const owner = await db.user.findFirst({
    where: { AND: [{ id: ownerId }, listOwnersOf(event)] },
    select: { id: true, name: true },
  });
  if (!owner) throw new AccessError();

  if (owner.id === viewerId) {
    // Purchases must never be part of this query.
    const items = await db.item.findMany({
      where: { eventId, ownerId, removedAt: null },
      select: itemFields,
      orderBy: [...itemOrder],
    });
    return { kind: 'owner', event: summarize(event), items };
  }

  const pair = await findPartner(db, viewerId);
  // On the partner's own list there is nothing to add up, because nobody buys their own gifts.
  const partner = pair?.id === ownerId ? null : pair;
  const buyers = { viewerId, partnerId: partner?.id };
  const rows = await db.item.findMany({
    where: { eventId, ownerId, OR: [{ removedAt: null }, { purchase: { buyerId: { in: idsOf(buyers) } } }] },
    select: { ...itemFields, revision: true, removedAt: true, purchase: true },
    orderBy: [...itemOrder],
  });
  const items = rows.map(({ revision, removedAt, purchase, ...item }) => ({
    ...item,
    purchase: describePurchase(buyers, { revision, removedAt }, purchase),
  }));
  return {
    kind: 'shopper',
    event: summarize(event),
    owner,
    items,
    partner: partner?.name ?? null,
    spentCents: sum(items.map(({ purchase }) => ('pricePaidCents' in purchase ? purchase.pricePaidCents : 0))),
  };
}

/** The name of the person the viewer shares spending with, if any. */
export async function getPartner(db: Database, viewerId: string): Promise<string | null> {
  await requireActiveUser(db, viewerId);
  return (await findPartner(db, viewerId))?.name ?? null;
}

export async function getShopping(db: Database, viewerId: string): Promise<Shopping> {
  await requireActiveUser(db, viewerId);
  const partner = await findPartner(db, viewerId);
  const purchases = await db.purchase.findMany({
    // A partner's gifts for the viewer must never be part of this query.
    where: { buyerId: { in: idsOf({ viewerId, partnerId: partner?.id }) }, item: { ownerId: { not: viewerId } } },
    select: {
      buyerId: true,
      pricePaidCents: true,
      itemRevision: true,
      item: {
        select: {
          id: true,
          name: true,
          revision: true,
          removedAt: true,
          event: { include: { listOwners: { select: { userId: true } } } },
          owner: { select: { id: true, name: true, active: true } },
        },
      },
    },
    orderBy: [
      { item: { event: { date: 'asc' } } },
      { item: { eventId: 'asc' } },
      { item: { owner: { name: 'asc' } } },
      { item: { ownerId: 'asc' } },
      { item: { position: 'asc' } },
    ],
  });

  const events = Map.groupBy(purchases, ({ item }) => item.event.id);
  const shopping = [...events.values()].map((inEvent) => {
    const { event } = first(inEvent).item;
    const people = [...Map.groupBy(inEvent, ({ item }) => item.owner.id).values()].map((forPerson) => ({
      ...describeOwner(event, first(forPerson).item.owner),
      totalCents: sum(forPerson.map((purchase) => purchase.pricePaidCents)),
      gifts: forPerson.map(({ buyerId, item, itemRevision, pricePaidCents }) => ({
        itemId: item.id,
        name: item.name,
        byPartner: buyerId !== viewerId,
        pricePaidCents,
        notice: noticeFor(item, itemRevision),
      })),
    }));
    return {
      event: summarize(event),
      totalCents: sum(people.map((person) => person.totalCents)),
      people,
    };
  });
  return {
    partner: partner?.name ?? null,
    events: shopping.sort((a, b) => Number(a.event.archived) - Number(b.event.archived)),
  };
}

function describeOwner(
  event: { everyoneHasList: boolean; listOwners: { userId: string }[] },
  { id, name, active }: { id: string; name: string; active: boolean },
) {
  const mayHaveList = event.everyoneHasList || event.listOwners.some(({ userId }) => userId === id);
  return { id, name, hasList: active && mayHaveList };
}

interface ItemState {
  revision: number;
  removedAt: Date | null;
}

interface Buyers {
  viewerId: string;
  partnerId: string | undefined;
}

const idsOf = ({ viewerId, partnerId }: Buyers): string[] => (partnerId ? [viewerId, partnerId] : [viewerId]);

function describePurchase(
  { viewerId, partnerId }: Buyers,
  item: ItemState,
  purchase: { buyerId: string; pricePaidCents: number | null; itemRevision: number } | null,
): Purchase {
  if (!purchase) return { status: 'available' };
  const isMine = purchase.buyerId === viewerId;
  if (!isMine && purchase.buyerId !== partnerId) return { status: 'bought-by-someone-else' };
  return {
    status: isMine ? 'bought-by-you' : 'bought-by-partner',
    pricePaidCents: purchase.pricePaidCents,
    notice: noticeFor(item, purchase.itemRevision),
  };
}

function noticeFor(item: ItemState, boughtRevision: number): PurchaseNotice {
  if (item.removedAt) return 'removed';
  return item.revision > boughtRevision ? 'changed' : null;
}

function sum(amounts: (number | null)[]): number {
  return amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0);
}

/** Groups are never empty, but the type system can't know that. */
function first<T>(group: T[]): T {
  const [item] = group;
  if (item === undefined) throw new Error('Empty group');
  return item;
}
