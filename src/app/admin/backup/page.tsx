import type { Metadata } from 'next';
import { requireAdminViewer } from '@/lib/auth';
import { backup } from '@/lib/backup';
import { AdminPage } from '../AdminPage';
import { DownloadBackup } from './DownloadBackup';
import { RestoreBackup } from './RestoreBackup';

export const metadata: Metadata = { title: 'Backup – Gift Registry' };

export default async function BackupPage() {
  const viewer = await requireAdminViewer();
  const copies = await backup.listCopies(viewer);
  return (
    <AdminPage title="Backup">
      <section aria-labelledby="download">
        <h2 id="download" className="text-2xl font-bold tracking-tight">
          Download a backup
        </h2>
        <p className="text-muted pt-1 pb-4">
          One encrypted file with everything in it, including who bought what. Keep it somewhere other than the
          server. Without the passphrase, nobody can open it, and that includes you.
        </p>
        <DownloadBackup />
      </section>
      <section aria-labelledby="restore" className="pt-10">
        <h2 id="restore" className="text-2xl font-bold tracking-tight">
          Restore a backup
        </h2>
        <p className="text-muted pt-1 pb-4">You’ll see what’s in it before anything changes.</p>
        <RestoreBackup copies={copies} />
      </section>
    </AdminPage>
  );
}
