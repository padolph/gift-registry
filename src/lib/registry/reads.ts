import type { Event } from '@/generated/prisma/client';
import type { Database } from '@/lib/database/database';
import type {
  CashGift,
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
 * Everything the app reads about items, purchases and cash gifts comes from this
 * file. Each function returns only what the viewer may receive, so its result is
 * safe to send to their browser. See the visibility rules in .ai/app-specification.md.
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
    // Purchases and cash gifts must never be looked up here.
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
  const given = await db.cashGift.findMany({
    where: { eventId, recipientId: ownerId, giverId: { in: idsOf(buyers) } },
    select: { giverId: true, amountCents: true, note: true },
  });
  const cashFrom = (giverId: string | undefined): CashGift | null => {
    const gift = given.find((candidate) => candidate.giverId === giverId);
    return gift ? { amountCents: gift.amountCents, note: gift.note } : null;
  };
  return {
    kind: 'shopper',
    event: summarize(event),
    owner,
    items,
    partner: partner?.name ?? null,
    cash: { yours: cashFrom(viewerId), partners: cashFrom(partner?.id) },
    spentCents: sum([
      ...items.map(({ purchase }) => ('pricePaidCents' in purchase ? purchase.pricePaidCents : 0)),
      ...given.map(({ amountCents }) => amountCents),
    ]),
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
  const spenders = { in: idsOf({ viewerId, partnerId: partner?.id }) };
  const event = { include: { listOwners: { select: { userId: true } } } };
  const owner = { select: { id: true, name: true, active: true } };
  // A partner's gifts for the viewer must never be part of these two queries.
  const purchases = await db.purchase.findMany({
    where: { buyerId: spenders, item: { ownerId: { not: viewerId } } },
    select: {
      buyerId: true,
      pricePaidCents: true,
      itemRevision: true,
      item: { select: { id: true, name: true, revision: true, removedAt: true, event, owner } },
    },
    orderBy: [{ item: { position: 'asc' } }, { itemId: 'asc' }],
  });
  const cashGifts = await db.cashGift.findMany({
    where: { giverId: spenders, recipientId: { not: viewerId } },
    select: { giverId: true, amountCents: true, note: true, event, recipient: owner },
  });

  const entries = [
    ...purchases.map((purchase) => ({ kind: 'gift' as const, event: purchase.item.event, person: purchase.item.owner, purchase })),
    ...cashGifts
      .toSorted((a, b) => Number(a.giverId !== viewerId) - Number(b.giverId !== viewerId))
      .map((cash) => ({ kind: 'cash' as const, event: cash.event, person: cash.recipient, cash })),
  ].sort(
    (a, b) =>
      Number(a.event.archivedAt !== null) - Number(b.event.archivedAt !== null) ||
      compare(a.event.date, b.event.date) ||
      compare(a.event.id, b.event.id) ||
      compare(a.person.name, b.person.name) ||
      compare(a.person.id, b.person.id),
  );

  const events = [...Map.groupBy(entries, (entry) => entry.event.id).values()].map((inEvent) => {
    const people = [...Map.groupBy(inEvent, ({ person }) => person.id).values()].map((forPerson) => {
      const gifts = forPerson.flatMap((entry) => (entry.kind === 'gift' ? [describeGift(viewerId, entry.purchase)] : []));
      const cash = forPerson.flatMap((entry) =>
        entry.kind === 'cash'
          ? [{ amountCents: entry.cash.amountCents, note: entry.cash.note, byPartner: entry.cash.giverId !== viewerId }]
          : [],
      );
      return {
        ...describeOwner(first(forPerson).event, first(forPerson).person),
        totalCents: sum([...gifts.map(({ pricePaidCents }) => pricePaidCents), ...cash.map(({ amountCents }) => amountCents)]),
        gifts,
        cash,
      };
    });
    return {
      event: summarize(first(inEvent).event),
      totalCents: sum(people.map((person) => person.totalCents)),
      people,
    };
  });
  return { partner: partner?.name ?? null, events };
}

interface OwnPurchase {
  buyerId: string;
  pricePaidCents: number | null;
  itemRevision: number;
  item: ItemState & { id: string; name: string };
}

function describeGift(viewerId: string, { buyerId, pricePaidCents, itemRevision, item }: OwnPurchase) {
  return {
    itemId: item.id,
    name: item.name,
    byPartner: buyerId !== viewerId,
    pricePaidCents,
    notice: noticeFor(item, itemRevision),
  };
}

/** The same order the database uses. */
const compare = (a: string, b: string): number => (a < b ? -1 : Number(a > b));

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
