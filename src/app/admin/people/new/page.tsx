import type { Metadata } from 'next';
import { requireAdminViewer } from '@/lib/auth';
import { AdminPage } from '../../AdminPage';
import { AddPersonForm } from './AddPersonForm';

export const metadata: Metadata = { title: 'Add a person – Gift Registry' };

export default async function AddPersonPage() {
  await requireAdminViewer();
  return (
    <AdminPage title="Add a person">
      <AddPersonForm />
    </AdminPage>
  );
}
