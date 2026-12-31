import type { Metadata } from 'next';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { buttonStyles } from '@/components/buttonStyles';
import { EventHeader } from '@/components/EventHeader';
import { ItemDetails } from '@/components/ItemDetails';
import { RefreshOnReturn } from '@/components/RefreshOnReturn';
import { requireViewer } from '@/lib/auth';
import type { ListView, OwnerItem } from '@/lib/listViews';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';
import { orNotFound } from '../../../../orNotFound';
import { OwnerList } from '../../../OwnerList';
import { ShopperList } from '../../../ShopperList';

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
        <ListContents list={list} />
      </div>
    </AppShell>
  );
}

function ListContents({ list }: { list: ListView }) {
  const { archived, id } = list.event;
  if (list.kind === 'owner' && !archived) return <OwnerList eventId={id} items={list.items} />;
  if (list.kind === 'owner') {
    return (
      <>
        <Link href={`/events/${id}/import`} className={`${buttonStyles.secondary} mb-4`}>
          Export your list
        </Link>
        <ItemList items={list.items} />
      </>
    );
  }
  return (
    <>
      <RefreshOnReturn />
      <ShopperList
        eventId={id}
        owner={list.owner}
        partner={list.partner}
        items={list.items}
        cash={list.cash}
        spentCents={list.spentCents}
        archived={archived}
      />
    </>
  );
}

function ItemList({ items }: { items: OwnerItem[] }) {
  if (items.length === 0) return <p className="text-muted text-lg">Nothing on this list yet.</p>;
  return (
    <ul className="border-line divide-line divide-y border-t">
      {items.map((item) => (
        <li key={item.id} className="py-3">
          <ItemDetails item={item} />
        </li>
      ))}
    </ul>
  );
}
