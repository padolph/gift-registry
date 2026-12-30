import type { AuditAction } from '@/generated/prisma/enums';
import type { Database } from '@/lib/database/database';

interface AuditRecord {
  action: AuditAction;
  /** Whose account it affected. */
  subjectId: string;
  /** Who did it, when that's someone else. */
  actorId?: string;
}

/** Never pass anything about purchases here. */
export async function recordAudit(db: Database, { action, subjectId, actorId = subjectId }: AuditRecord): Promise<void> {
  await db.auditEntry.create({ data: { action, subjectId, actorId } });
}
