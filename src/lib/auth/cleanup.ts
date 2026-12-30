import type { Queryable } from '@/lib/database/database';

/**
 * Deletes whatever has expired. Anyone can start a sign-in, and each attempt adds a
 * row, so without this a stranger could slowly fill the database.
 */
export async function removeExpired(db: Queryable, now = new Date()): Promise<void> {
  const expired = { where: { expiresAt: { lt: now } } };
  await db.verification.deleteMany(expired);
  await db.session.deleteMany(expired);
  await db.invite.deleteMany(expired);
}
