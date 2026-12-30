// Creates a one-time sign-in link for an admin. Use it to set up the first admin,
// or when an admin has lost every device. Only someone with access to the server
// can run it:
//   docker compose exec app node admin-link.mjs "Sam"
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';
import Database from 'better-sqlite3';

const HOURS = 72;

function fail(message) {
  console.error(message);
  process.exit(1);
}

const name = process.argv.slice(2).join(' ').trim();
const siteUrl = process.env.SITE_URL ?? 'http://localhost:3000';
const databasePath = process.env.DATABASE_PATH ?? path.join('local-data', 'gift-registry.db');

const db = new Database(databasePath, { fileMustExist: true, timeout: 5000 });
db.pragma('foreign_keys = ON');

// The same text format that Prisma uses for dates.
const timestamp = (date) => date.toISOString().replace('Z', '+00:00');

const createLink = db.transaction(() => {
  const now = new Date();
  const admins = db.prepare(`SELECT "id", "name" FROM "User" WHERE "role" = 'ADMIN' AND "active" = 1 ORDER BY "name"`).all();
  let admin = admins.find((user) => user.name.toLowerCase() === name.toLowerCase());

  if (!admin) {
    const { users } = db.prepare('SELECT count(*) AS "users" FROM "User"').get();
    if (users > 0) {
      return { error: `Give the name of an admin: ${admins.map((user) => user.name).join(', ')}` };
    }
    if (!name) return { error: 'Give the first admin a name, for example: node admin-link.mjs "Sam"' };
    admin = { id: randomUUID(), name };
    db.prepare(`INSERT INTO "User" ("id", "name", "role", "createdAt", "updatedAt") VALUES (?, ?, 'ADMIN', ?, ?)`).run(
      admin.id,
      admin.name,
      timestamp(now),
      timestamp(now),
    );
  }

  // A lost device must stop working right away, not when the link is used.
  db.prepare('DELETE FROM "Session" WHERE "userId" = ?').run(admin.id);
  db.prepare('DELETE FROM "Passkey" WHERE "userId" = ?').run(admin.id);
  db.prepare('DELETE FROM "Invite" WHERE "userId" = ?').run(admin.id);

  const token = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO "Invite" ("id", "tokenHash", "userId", "expiresAt", "createdAt") VALUES (?, ?, ?, ?, ?)').run(
    randomUUID(),
    createHash('sha256').update(token).digest('hex'),
    admin.id,
    timestamp(new Date(now.getTime() + HOURS * 60 * 60 * 1000)),
    timestamp(now),
  );
  db.prepare(`INSERT INTO "AuditEntry" ("id", "action", "subjectId", "createdAt") VALUES (?, 'INVITE_CREATED', ?, ?)`).run(
    randomUUID(),
    admin.id,
    timestamp(now),
  );
  return { admin, token };
});

const { error, admin, token } = createLink.immediate();
db.close();
if (error) fail(error);

// The part after # never leaves the browser, so it stays out of server logs.
console.log(`Link for ${admin.name}. It works once and expires in ${HOURS} hours. Keep it private.

${siteUrl}/invite#${token}
`);
