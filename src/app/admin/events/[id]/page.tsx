import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { AccessError } from '@/lib/registry';
import { AdminPage } from '../../AdminPage';
import { EventForm } from '../EventForm';

export const metadata: Metadata = { title: 'Event – Gift Registry' };

interface EventSettingsPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventSettingsPage({ params }: EventSettingsPageProps) {
  const viewer = await requireAdminViewer();
  const { id } = await params;
  const event = await admin.getEventSettings(viewer, id).catch((error: unknown) => {
    if (error instanceof AccessError) notFound();
    throw error;
  });
  const people = await admin.listPeople(viewer);
  return (
    <AdminPage title={event.name} wrap={event.wrap}>
      <EventForm
        event={event}
        people={people.filter(({ status }) => status !== 'off').map(({ id, name }) => ({ id, name }))}
      />
    </AdminPage>
  );
}
