import type { Metadata } from 'next';
import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { AdminPage } from '../../AdminPage';
import { EventForm } from '../EventForm';

export const metadata: Metadata = { title: 'Add an event – Gift Registry' };

export default async function AddEventPage() {
  const people = await admin.listPeople(await requireAdminViewer());
  return (
    <AdminPage title="Add an event">
      <EventForm people={people.filter(({ status }) => status !== 'off').map(({ id, name }) => ({ id, name }))} />
    </AdminPage>
  );
}
