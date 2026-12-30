import type { Viewer } from '@/lib/auth/account';
import { recordAudit } from '@/lib/auth/audit';
import type { Database, Queryable } from '@/lib/database/database';
import { requireEvent } from '@/lib/registry/access';
import { eraseEvent } from '@/lib/registry/events';
import type { Wrap } from '@/lib/wraps';
import { asAdmin, asRecentAdmin, requireAdmin } from './access';
import type { EventInput } from './input';
import { failure, type AdminResult } from './result';

export type { EventInput } from './input';

export interface EventSettings {
  id: string;
  name: string;
  /** A calendar date, YYYY-MM-DD. */
  date: string;
  wrap: Wrap;
  archived: boolean;
  /** Only people whose accounts are on. */
  listOwnerIds: 'everyone' | string[];
}

export async function getEventSettings(db: Database, viewer: Viewer, id: string): Promise<EventSettings> {
  await requireAdmin(db, viewer);
  const { name, date, wrap, archivedAt, everyoneHasList } = await requireEvent(db, id);
  const owners = await db.eventListOwner.findMany({
    where: { eventId: id, user: { active: true } },
    select: { userId: true },
  });
  return {
    id,
    name,
    date,
    wrap,
    archived: archivedAt !== null,
    listOwnerIds: everyoneHasList ? 'everyone' : owners.map(({ userId }) => userId),
  };
}

/** Returns the chosen people without repeats, or null if any of them can't have a list. */
async function checkOwners(tx: Queryable, listOwnerIds: EventInput['listOwnerIds']): Promise<string[] | null> {
  if (listOwnerIds === 'everyone') return [];
  const ids = [...new Set(listOwnerIds)];
  const found = await tx.user.count({ where: { id: { in: ids }, active: true } });
  return found === ids.length ? ids : null;
}

const badOwners = () => failure('Someone you chose is no longer active. Reload the page and choose again.', 'listOwnerIds');

export function addEvent(db: Database, viewer: Viewer, input: EventInput): Promise<AdminResult<{ id: string }>> {
  return asAdmin(db, viewer, async (tx) => {
    const owners = await checkOwners(tx, input.listOwnerIds);
    if (!owners) return badOwners();
    const { id } = await tx.event.create({
      data: {
        name: input.name,
        date: input.date,
        wrap: input.wrap,
        everyoneHasList: input.listOwnerIds === 'everyone',
        listOwners: { create: owners.map((userId) => ({ userId })) },
      },
    });
    await recordAudit(tx, { action: 'EVENT_ADDED', actorId: viewer.id, eventId: id });
    return { success: true, id };
  });
}

/** Taking away someone's list only hides it. Their gifts come back if they're chosen again. */
export function changeEvent(db: Database, viewer: Viewer, id: string, input: EventInput): Promise<AdminResult> {
  return asAdmin(db, viewer, async (tx) => {
    const event = await requireEvent(tx, id);
    if (event.archivedAt) return failure('This event is archived. Reopen it to make changes.');
    const owners = await checkOwners(tx, input.listOwnerIds);
    if (!owners) return badOwners();

    await tx.event.update({
      where: { id },
      data: {
        name: input.name,
        date: input.date,
        wrap: input.wrap,
        everyoneHasList: input.listOwnerIds === 'everyone',
      },
    });
    // People who are turned off aren't shown on the form, so leave their places alone.
    await tx.eventListOwner.deleteMany({ where: { eventId: id, userId: { notIn: owners }, user: { active: true } } });
    for (const userId of owners) {
      await tx.eventListOwner.upsert({
        where: { eventId_userId: { eventId: id, userId } },
        create: { eventId: id, userId },
        update: {},
      });
    }
    await recordAudit(tx, { action: 'EVENT_CHANGED', actorId: viewer.id, eventId: id });
    return { success: true };
  });
}

export function setArchived(db: Database, viewer: Viewer, id: string, archived: boolean): Promise<AdminResult> {
  return asAdmin(db, viewer, async (tx) => {
    await requireEvent(tx, id);
    await tx.event.update({ where: { id }, data: { archivedAt: archived ? new Date() : null } });
    await recordAudit(tx, { action: archived ? 'EVENT_ARCHIVED' : 'EVENT_REOPENED', actorId: viewer.id, eventId: id });
    return { success: true };
  });
}

/** Can't be undone, so it needs a recent sign-in, unlike other changes to events. */
export function deleteEvent(db: Database, viewer: Viewer, id: string): Promise<AdminResult> {
  return asRecentAdmin(db, viewer, async (tx) => {
    await requireEvent(tx, id);
    await eraseEvent(tx, id);
    await recordAudit(tx, { action: 'EVENT_DELETED', actorId: viewer.id });
    return { success: true };
  });
}
