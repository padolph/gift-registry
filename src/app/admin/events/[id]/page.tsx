import type { Metadata } from 'next';
import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { orNotFound } from '../../../orNotFound';
import { AdminPage } from '../../AdminPage';
import { DeleteEvent } from '../DeleteEvent';
import { EventForm } from '../EventForm';

export const metadata: Metadata = { title: 'Event – Gift Registry' };

interface EventSettingsPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventSettingsPage({ params }: EventSettingsPageProps) {
  const viewer = await requireAdminViewer();
  const { id } = await params;
  const event = await orNotFound(admin.getEventSettings(viewer, id));
  const people = await admin.listPeople(viewer);
  return (
    <AdminPage title={event.name} wrap={event.wrap}>
      <EventForm
        event={event}
        people={people.filter(({ status }) => status !== 'off').map(({ id, name }) => ({ id, name }))}
      />
      <DeleteEvent id={event.id} name={event.name} />
    </AdminPage>
  );
}
