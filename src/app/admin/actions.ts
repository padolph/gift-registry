'use server';

import { revalidatePath } from 'next/cache';
import {
  admin,
  eventSchema,
  idSchema,
  parseInput,
  personSchema,
  type AdminResult,
  type EventInput,
  type PersonInput,
} from '@/lib/admin';
import { inviteLink, requireAdminViewer } from '@/lib/auth';

type LinkResult = AdminResult<{ link: string }>;

/** The arguments can be anything, because a browser can call these directly. */
export async function addPersonAction(input: PersonInput): Promise<LinkResult> {
  const viewer = await requireAdminViewer();
  const parsed = parseInput(personSchema, input);
  if (!parsed.success) return parsed;
  const result = await admin.addPerson(viewer, parsed.data);
  if (!result.success) return result;
  revalidatePath('/', 'layout');
  return { success: true, link: inviteLink(result.token) };
}

export async function renamePersonAction(id: string, name: string): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  const parsed = parseInput(personSchema.shape.name, name);
  if (!parsed.success) return { ...parsed, field: 'name' };
  return finish(await admin.renamePerson(viewer, idSchema.parse(id), parsed.data));
}

export async function createLinkAction(id: string): Promise<LinkResult> {
  const viewer = await requireAdminViewer();
  const result = await admin.createLink(viewer, idSchema.parse(id));
  if (!result.success) return result;
  revalidatePath('/', 'layout');
  return { success: true, link: inviteLink(result.token) };
}

export async function setAdminAction(id: string, isAdmin: boolean): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  return finish(await admin.setAdmin(viewer, idSchema.parse(id), isAdmin === true));
}

/** A null partner ends the sharing. */
export async function setPartnerAction(id: string, partnerId: string | null): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  return finish(await admin.setPartner(viewer, idSchema.parse(id), idSchema.nullable().parse(partnerId)));
}

export async function setActiveAction(id: string, active: boolean): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  return finish(await admin.setActive(viewer, idSchema.parse(id), active === true));
}

/** Adds an event, or changes the one with this ID. */
export async function saveEventAction(id: string | null, input: EventInput): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  const parsed = parseInput(eventSchema, input);
  if (!parsed.success) return parsed;
  return finish(
    id === null
      ? await admin.addEvent(viewer, parsed.data)
      : await admin.changeEvent(viewer, idSchema.parse(id), parsed.data),
  );
}

export async function setArchivedAction(id: string, archived: boolean): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  return finish(await admin.setArchived(viewer, idSchema.parse(id), archived === true));
}

/**
 * Doesn't refresh the page it was called from, because that event is gone. The form
 * moves on to the Admin page instead, which always loads fresh data.
 */
export async function deleteEventAction(id: string): Promise<AdminResult> {
  const viewer = await requireAdminViewer();
  return admin.deleteEvent(viewer, idSchema.parse(id));
}

/** Refreshes every page that might show what changed. */
function finish(result: AdminResult): AdminResult {
  if (result.success) revalidatePath('/', 'layout');
  return result;
}
