import type { Prisma } from '@/generated/prisma/client';
import type { Queryable } from '@/lib/database/database';

/**
 * Thrown when a viewer may not see something, or it doesn't exist. The message is
 * always the same, so it can't reveal which.
 */
export class AccessError extends Error {
  constructor() {
    super('Not found');
    this.name = 'AccessError';
  }
}

export async function requireActiveUser(db: Queryable, userId: string) {
  const user = await db.user.findFirst({ where: { id: userId, active: true }, select: { id: true, name: true } });
  if (!user) throw new AccessError();
  return user;
}

/** The person someone shares their spending with, if any. */
export async function findPartner(db: Queryable, userId: string): Promise<{ id: string; name: string } | null> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { spendingGroup: true } });
  if (!user?.spendingGroup) return null;
  return db.user.findFirst({
    where: { spendingGroup: user.spendingGroup, id: { not: userId } },
    select: { id: true, name: true },
  });
}

export async function requireEvent(db: Queryable, eventId: string) {
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event) throw new AccessError();
  return event;
}

/** Whether someone is active and has a list in an event. */
export async function hasOpenList(db: Queryable, event: { id: string; everyoneHasList: boolean }, userId: string) {
  return (await db.user.count({ where: { AND: [{ id: userId }, listOwnersOf(event)] } })) > 0;
}

/** Matches the active users who may have a list in an event. */
export function listOwnersOf(event: { id: string; everyoneHasList: boolean }): Prisma.UserWhereInput {
  return event.everyoneHasList ? { active: true } : { active: true, ownedLists: { some: { eventId: event.id } } };
}
