import { createHash, randomBytes } from 'node:crypto';
import type { Queryable } from '@/lib/database/database';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function usable(token: string) {
  return { tokenHash: hashToken(token), usedAt: null, expiresAt: { gt: new Date() }, user: { active: true } };
}

const INVITE_MS = 72 * 60 * 60 * 1000;

/**
 * Creates a one-time link's token for someone and ends their old access at once, so
 * a lost device stops working right away. scripts/admin-link.mjs does the same.
 */
export async function issueInvite(tx: Queryable, userId: string): Promise<string> {
  await endAccess(tx, userId);
  const token = randomBytes(32).toString('base64url');
  await tx.invite.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + INVITE_MS) },
  });
  return token;
}

/** Signs someone out everywhere and turns off their passkeys and links. */
export async function endAccess(tx: Queryable, userId: string): Promise<void> {
  await tx.session.deleteMany({ where: { userId } });
  await tx.passkey.deleteMany({ where: { userId } });
  await tx.invite.deleteMany({ where: { userId } });
}

/** Looks up a link that can still be used, without using it. */
export async function findInvite(db: Queryable, token: string | null | undefined) {
  if (!token) return null;
  return db.invite.findFirst({
    where: usable(token),
    select: { id: true, user: { select: { id: true, name: true } } },
  });
}

/** Uses up a link. Returns false if it can't be used, even when two requests race. */
export async function claimInvite(db: Queryable, token: string | null | undefined, userId: string): Promise<boolean> {
  if (!token) return false;
  const { count } = await db.invite.updateMany({ where: { ...usable(token), userId }, data: { usedAt: new Date() } });
  return count === 1;
}
