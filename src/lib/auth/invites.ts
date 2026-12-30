import { createHash } from 'node:crypto';
import type { Database } from '@/lib/database/database';

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function usable(token: string) {
  return { tokenHash: hashToken(token), usedAt: null, expiresAt: { gt: new Date() }, user: { active: true } };
}

/** Looks up a link that can still be used, without using it. */
export async function findInvite(db: Database, token: string | null | undefined) {
  if (!token) return null;
  return db.invite.findFirst({
    where: usable(token),
    select: { id: true, user: { select: { id: true, name: true } } },
  });
}

/** Uses up a link. Returns false if it can't be used, even when two requests race. */
export async function claimInvite(db: Database, token: string | null | undefined, userId: string): Promise<boolean> {
  if (!token) return false;
  const { count } = await db.invite.updateMany({ where: { ...usable(token), userId }, data: { usedAt: new Date() } });
  return count === 1;
}
