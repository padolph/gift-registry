import type { AuditAction } from '@/generated/prisma/enums';
import type { Queryable } from '@/lib/database/database';

interface AuditRecord {
  action: AuditAction;
  /** Missing only if a restore removed the person who did it. */
  actorId?: string;
  /** Whose account it affected, if any. */
  subjectId?: string;
  /** Which event it affected, if any. */
  eventId?: string;
}

/** Never pass anything about purchases here. */
export async function recordAudit(db: Queryable, record: AuditRecord): Promise<void> {
  await db.auditEntry.create({ data: record });
}
