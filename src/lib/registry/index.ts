import { getDatabase } from '@/lib/database/database';
import * as reads from './reads';

/**
 * The only way pages and actions reach the database. The linter blocks every
 * other route. Pass the signed-in user's ID as the viewer, never one from a
 * form or an address.
 */
export const registry = {
  listEvents: (viewerId: string) => reads.listEvents(getDatabase(), viewerId),
  getEvent: (viewerId: string, eventId: string) => reads.getEvent(getDatabase(), viewerId, eventId),
  getList: (viewerId: string, eventId: string, ownerId: string) =>
    reads.getList(getDatabase(), viewerId, eventId, ownerId),
  getShopping: (viewerId: string) => reads.getShopping(getDatabase(), viewerId),
};

/** Opens the database, applying any new migrations, and confirms that it answers. */
export async function checkDatabase(): Promise<void> {
  await getDatabase().$queryRaw`SELECT 1`;
}

export { AccessError } from './access';
