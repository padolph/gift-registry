import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { AccessError } from '@/lib/registry';
import { AdminPage } from '../../AdminPage';
import { PersonSettings } from './PersonSettings';

export const metadata: Metadata = { title: 'Person – Gift Registry' };

interface PersonPageProps {
  params: Promise<{ id: string }>;
}

export default async function PersonPage({ params }: PersonPageProps) {
  const viewer = await requireAdminViewer();
  const { id } = await params;
  const person = await admin.getPerson(viewer, id).catch((error: unknown) => {
    if (error instanceof AccessError) notFound();
    throw error;
  });
  const partners = await admin.listAvailablePartners(viewer, id);
  return (
    <AdminPage title={person.name}>
      <PersonSettings person={person} partners={partners} isViewer={person.id === viewer.id} />
    </AdminPage>
  );
}
