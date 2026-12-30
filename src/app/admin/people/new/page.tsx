import type { Metadata } from 'next';
import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { AdminPage } from '../../AdminPage';
import { AddPersonForm } from './AddPersonForm';

export const metadata: Metadata = { title: 'Add a person – Gift Registry' };

export default async function AddPersonPage() {
  const viewer = await requireAdminViewer();
  const partners = await admin.listAvailablePartners(viewer);
  return (
    <AdminPage title="Add a person">
      <AddPersonForm partners={partners} />
    </AdminPage>
  );
}
