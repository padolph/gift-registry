import type { Viewer } from '@/lib/auth/account';
import { recordAudit } from '@/lib/auth/audit';
import { endAccess, issueInvite } from '@/lib/auth/invites';
import type { Database, Queryable } from '@/lib/database/database';
import { AccessError } from '@/lib/registry/access';
import { asRecentAdmin, requireAdmin } from './access';
import type { PersonInput } from './input';
import { failure, type AdminResult } from './result';
import { checkPartner, endSharing, startSharing } from './sharing';

export interface PersonName {
  id: string;
  name: string;
}

export interface Person extends PersonName {
  isAdmin: boolean;
  /** Joined means they have a passkey. Off means an admin turned off their account. */
  status: 'joined' | 'invited' | 'needs-link' | 'off';
  /** Who they share their spending with. */
  partner: PersonName | null;
}

async function readPeople(db: Queryable): Promise<Person[]> {
  const users = await db.user.findMany({
    select: {
      id: true,
      name: true,
      role: true,
      active: true,
      spendingGroup: true,
      passkeys: { select: { id: true }, take: 1 },
      invites: { where: { usedAt: null, expiresAt: { gt: new Date() } }, select: { id: true }, take: 1 },
    },
    orderBy: [{ active: 'desc' }, { name: 'asc' }],
  });
  return users.map(({ id, name, role, active, spendingGroup, passkeys, invites }) => ({
    id,
    name,
    isAdmin: role === 'ADMIN',
    status: !active ? 'off' : passkeys.length > 0 ? 'joined' : invites.length > 0 ? 'invited' : 'needs-link',
    partner: describePartner(users.find((other) => spendingGroup && other.spendingGroup === spendingGroup && other.id !== id)),
  }));
}

function describePartner(user: PersonName | undefined): PersonName | null {
  return user ? { id: user.id, name: user.name } : null;
}

export async function listPeople(db: Database, viewer: Viewer): Promise<Person[]> {
  await requireAdmin(db, viewer);
  return readPeople(db);
}

export async function getPerson(db: Queryable, viewer: Viewer, id: string): Promise<Person> {
  await requireAdmin(db, viewer);
  const person = (await readPeople(db)).find((each) => each.id === id);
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
  { name, isAdmin, partnerId }: PersonInput,
): Promise<AdminResult<{ id: string; token: string }>> {
  return asRecentAdmin(db, viewer, async (tx) => {
    if (await nameTaken(tx, name)) return taken(name);
    const problem = partnerId === null ? null : await checkPartner(tx, partnerId);
    if (problem) return problem;
    const { id } = await tx.user.create({ data: { name, role: isAdmin ? 'ADMIN' : 'MEMBER' } });
    await recordAudit(tx, { action: 'PERSON_ADDED', actorId: viewer.id, subjectId: id });
    const token = await issueInvite(tx, id);
    await recordAudit(tx, { action: 'INVITE_CREATED', actorId: viewer.id, subjectId: id });
    if (partnerId !== null) await startSharing(tx, viewer, [id, partnerId]);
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

/** Pairs someone with a new partner, or with nobody. Ends any pairing they had before. */
export function setPartner(db: Database, viewer: Viewer, id: string, partnerId: string | null): Promise<AdminResult> {
  return asRecentAdmin(db, viewer, async (tx) => {
    const { partner, status } = await getPerson(tx, viewer, id);
    if (partnerId === (partner?.id ?? null)) return { success: true };
    if (partnerId === null) {
      await endSharing(tx, viewer, id);
      return { success: true };
    }
    if (status === 'off') return failure('Turn this account back on first.');
    const problem = await checkPartner(tx, partnerId, id);
    if (problem) return problem;
    await endSharing(tx, viewer, id);
    await startSharing(tx, viewer, [id, partnerId]);
    return { success: true };
  });
}

/** The people someone could share spending with, including whoever it is now. Leave out the ID for someone new. */
export async function listAvailablePartners(db: Database, viewer: Viewer, id?: string): Promise<PersonName[]> {
  return (await listPeople(db, viewer))
    .filter((person) => person.id !== id && (person.partner ? person.partner.id === id : person.status !== 'off'))
    .map(({ id: personId, name }) => ({ id: personId, name }));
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
