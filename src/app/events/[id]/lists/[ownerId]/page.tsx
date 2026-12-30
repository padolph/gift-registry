import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { EventHeader } from '@/components/EventHeader';
import { ItemDetails } from '@/components/ItemDetails';
import { requireViewer } from '@/lib/auth';
import type { OwnerItem } from '@/lib/listViews';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';
import { orNotFound } from '../../../../orNotFound';
import { OwnerList } from '../../../OwnerList';

export const metadata: Metadata = { title: 'Gift list – Gift Registry' };

interface ListPageProps {
  params: Promise<{ id: string; ownerId: string }>;
}

export default async function ListPage({ params }: ListPageProps) {
  const viewer = await requireViewer();
  const { id, ownerId } = await params;
  const list = await orNotFound(registry.getList(viewer.id, id, ownerId));
  const { event } = list;
  const isMine = list.kind === 'owner';
  return (
    <AppShell nav={navFor(viewer)} current="/" wrap={event.wrap}>
      <EventHeader
        wrap={event.wrap}
        title={isMine ? 'Your list' : `${list.owner.name}’s list`}
        subtitle={isMine ? 'We’ll never show you what’s been bought.' : `${list.owner.name} can’t see what’s been bought.`}
        back={{ label: event.name, href: `/events/${event.id}` }}
      />
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        {isMine && !event.archived ? (
          <OwnerList eventId={event.id} items={list.items} />
        ) : (
          <ItemList items={list.items} />
        )}
      </div>
    </AppShell>
  );
}

function ItemList({ items }: { items: OwnerItem[] }) {
  if (items.length === 0) return <p className="text-muted text-lg">Nothing on this list yet.</p>;
  return (
    <ul className="border-line divide-line divide-y border-t">
      {items.map((item) => (
        <li key={item.id} className="py-5">
          <ItemDetails item={item} />
        </li>
      ))}
    </ul>
  );
}
