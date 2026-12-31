import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { EventHeader } from '@/components/EventHeader';
import { requireViewer } from '@/lib/auth';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';
import { orNotFound } from '../../../orNotFound';
import { ExportList } from '../../ExportList';
import { ImportList } from '../../ImportList';

export const metadata: Metadata = { title: 'Import or export – Gift Registry' };

interface ImportPageProps {
  params: Promise<{ id: string }>;
}

/** Only ever about the viewer's own list, so the address has nobody's ID in it. */
export default async function ImportPage({ params }: ImportPageProps) {
  const viewer = await requireViewer();
  const { id } = await params;
  const list = await orNotFound(registry.getList(viewer.id, id, viewer.id));
  if (list.kind !== 'owner') notFound();
  const { event, items } = list;
  const listHref = `/events/${event.id}/lists/${viewer.id}`;
  return (
    <AppShell nav={navFor(viewer)} current="/" wrap={event.wrap}>
      <EventHeader
        wrap={event.wrap}
        title="Import or export"
        subtitle={`Your list for ${event.name}`}
        back={{ label: 'Your list', href: listHref }}
      />
      <div className="mx-auto grid max-w-3xl grid-cols-1 gap-10 px-5 sm:px-8">
        {!event.archived && (
          <section aria-labelledby="import">
            <h2 id="import" className="text-2xl font-bold tracking-tight">
              Import gifts
            </h2>
            <p className="text-muted pt-1 pb-4">
              Bring in gifts from a list file, such as your list from another event. You’ll see them all first, and
              nothing already on your list changes.
            </p>
            <ImportList eventId={event.id} listHref={listHref} items={items} />
          </section>
        )}
        <section aria-labelledby="export">
          <h2 id="export" className="text-2xl font-bold tracking-tight">
            Export your list
          </h2>
          <p className="text-muted pt-1 pb-4">
            Keep a copy, or import it into another event to move your list there. It has only what you typed, but it isn’t encrypted, so anyone
            who gets the file can read it.
          </p>
          <ExportList items={items} />
        </section>
      </div>
    </AppShell>
  );
}
