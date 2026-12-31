import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { openDatabase, type Database } from '@/lib/database/database';

export interface TestDatabase {
  db: Database;
  /** Every SQL statement run since the last time this was emptied. */
  queries: string[];
  path: string;
  close: () => Promise<void>;
}

export function openTestDatabase(): TestDatabase {
  const dir = mkdtempSync(path.join(tmpdir(), 'registry-'));
  const queries: string[] = [];
  const databasePath = path.join(dir, 'test.db');
  const db = openDatabase(databasePath, { onQuery: (sql) => queries.push(sql) });
  return {
    db,
    queries,
    path: databasePath,
    close: async () => {
      await db.$disconnect();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/** Invented people: Dad is an admin with a list, like everyone else. */
export async function createFamily(db: Database) {
  const [dad, nora, theo, june] = await Promise.all([
    db.user.create({ data: { id: 'user-dad', name: 'Dad', role: 'ADMIN' } }),
    db.user.create({ data: { id: 'user-nora', name: 'Nora' } }),
    db.user.create({ data: { id: 'user-theo', name: 'Theo' } }),
    db.user.create({ data: { id: 'user-june', name: 'Grandma June' } }),
  ]);
  const holiday = await db.event.create({
    data: { id: 'event-holiday', name: 'Winter holiday', date: '2027-12-25', wrap: 'pine' },
  });
  const birthday = await db.event.create({
    data: {
      id: 'event-birthday',
      name: 'Nora’s birthday',
      date: '2027-03-14',
      everyoneHasList: false,
      listOwners: { create: { userId: nora.id } },
    },
  });

  const addItem = (id: string, ownerId: string, position: number, eventId = holiday.id) =>
    db.item.create({
      data: { id, eventId, ownerId, position, name: `Gift ${id}`, description: `About ${id}`, priceCents: 1000 },
    });
  await addItem('nora-mug', nora.id, 1);
  await addItem('nora-book', nora.id, 2);
  await addItem('nora-socks', nora.id, 3);
  await addItem('dad-skillet', dad.id, 1);
  await addItem('june-kneeler', june.id, 1);
  await addItem('nora-kite', nora.id, 1, birthday.id);

  const buy = (itemId: string, buyerId: string, pricePaidCents: number | null = null) =>
    db.purchase.create({ data: { itemId, buyerId, pricePaidCents, itemRevision: 1 } });

  const giveCash = (recipientId: string, giverId: string, amountCents: number, note: string | null = null) =>
    db.cashGift.create({ data: { eventId: holiday.id, recipientId, giverId, amountCents, note } });

  /** Makes two people share their spending. */
  const pair = (...ids: [string, string]) =>
    db.user.updateMany({ where: { id: { in: ids } }, data: { spendingGroup: ids.join() } });

  return { dad, nora, theo, june, holiday, birthday, buy, giveCash, pair };
}
