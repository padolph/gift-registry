import type { Viewer } from '@/lib/auth/account';
import { recordAudit } from '@/lib/auth/audit';
import { endAccess, issueInvite } from '@/lib/auth/invites';
import type { Database, Queryable } from '@/lib/database/database';
import { AccessError } from '@/lib/registry/access';
import { asRecentAdmin, requireAdmin } from './access';
import type { PersonInput } from './input';
import { failure, type AdminResult } from './result';

export interface Person {
  id: string;
  name: string;
  isAdmin: boolean;
  /** Joined means they have a passkey. Off means an admin turned off their account. */
  status: 'joined' | 'invited' | 'needs-link' | 'off';
}

async function readPeople(db: Queryable, id?: string): Promise<Person[]> {
  const users = await db.user.findMany({
    where: { id },
    select: {
      id: true,
      name: true,
      role: true,
      active: true,
      passkeys: { select: { id: true }, take: 1 },
      invites: { where: { usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true }, take: 1 },
    },
    orderBy: [{ active: 'desc' }, { name: 'asc' }],
  });
  return users.map(({ id, name, role, active, passkeys, invites }) => ({
    id,
    name,
    isAdmin: role === 'ADMIN',
    status: !active ? 'off' : passkeys.length > 0 ? 'joined' : invites.length > 0 ? 'invited' : 'needs-link',
  }));
}

export async function listPeople(db: Database, viewer: Viewer): Promise<Person[]> {
  await requireAdmin(db, viewer);
  return readPeople(db);
}

export async function getPerson(db: Queryable, viewer: Viewer, id: string): Promise<Person> {
  await requireAdmin(db, viewer);
  const [person] = await readPeople(db, id);
  if (!person) throw new AccessError();
  return person;
}

async function nameTaken(tx: Queryable, name: string, exceptId?: string): Promise<boolean> {
  const users = await tx.user.findMany({ select: { id: true, name: true } });
  return users.some((user) => user.id !== exceptId && user.name.toLowerCase() === name.toLowerCase());
}

const taken = (name: string) =>
  failure(`Someone is already called ${name}. Add something to tell them apart, such as an initial.`, 'name');

export function addPerson(
  db: Database,
  viewer: Viewer,
  { name, isAdmin }: PersonInput,
): Promise<AdminResult<{ id: string; token: string }>> {
  return asRecentAdmin(db, viewer, async (tx) => {
    if (await nameTaken(tx, name)) return taken(name);
    const { id } = await tx.user.create({ data: { name, role: isAdmin ? 'ADMIN' : 'MEMBER' } });
    await recordAudit(tx, { action: 'PERSON_ADDED', actorId: viewer.id, subjectId: id });
    const token = await issueInvite(tx, id);
    await recordAudit(tx, { action: 'INVITE_CREATED', actorId: viewer.id, subjectId: id });
    return { success: true, id, token };
  });
}

export function renamePerson(db: Database, viewer: Viewer, id: string, name: string): Promise<AdminResult> {
  return asRecentAdmin(db, viewer, async (tx) => {
    await getPerson(tx, viewer, id);
    if (await nameTaken(tx, name, id)) return taken(name);
    await tx.user.update({ where: { id }, data: { name } });
    await recordAudit(tx, { action: 'PERSON_RENAMED', actorId: viewer.id, subjectId: id });
    return { success: true };
  });
}

export function createLink(db: Database, viewer: Viewer, id: string): Promise<AdminResult<{ token: string }>> {
  return asRecentAdmin(db, viewer, async (tx) => {
    const { status } = await getPerson(tx, viewer, id);
    if (id === viewer.id) return failure('A new link would sign you out. Add passkeys on your Account page instead.');
    if (status === 'off') return failure('Turn this account back on first.');
    const token = await issueInvite(tx, id);
    await recordAudit(tx, { action: 'INVITE_CREATED', actorId: viewer.id, subjectId: id });
    return { success: true, token };
  });
}

/**
 * Nobody can change their own role or turn themselves off. Since only an active
 * admin can do either, that also means there is always at least one admin.
 */
const NOT_YOURSELF = 'You can’t do this to your own account. Ask another admin.';

export function setAdmin(db: Database, viewer: Viewer, id: string, isAdmin: boolean): Promise<AdminResult> {
  return asRecentAdmin(db, viewer, async (tx) => {
    const { status } = await getPerson(tx, viewer, id);
    if (id === viewer.id) return failure(NOT_YOURSELF);
    if (status === 'off') return failure('Turn this account back on first.');
    await tx.user.update({ where: { id }, data: { role: isAdmin ? 'ADMIN' : 'MEMBER' } });
    await recordAudit(tx, { action: isAdmin ? 'ADMIN_GRANTED' : 'ADMIN_REMOVED', actorId: viewer.id, subjectId: id });
    return { success: true };
  });
}

export function setActive(db: Database, viewer: Viewer, id: string, active: boolean): Promise<AdminResult> {
  return asRecentAdmin(db, viewer, async (tx) => {
    await getPerson(tx, viewer, id);
    if (id === viewer.id) return failure(NOT_YOURSELF);
    await tx.user.update({ where: { id }, data: { active } });
    if (!active) await endAccess(tx, id);
    await recordAudit(tx, {
      action: active ? 'PERSON_TURNED_ON' : 'PERSON_TURNED_OFF',
      actorId: viewer.id,
      subjectId: id,
    });
    return { success: true };
  });
}
