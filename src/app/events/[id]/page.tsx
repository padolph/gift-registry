import type { Metadata } from 'next';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { EventHeader } from '@/components/EventHeader';
import { Icon } from '@/components/Icon';
import { RefreshOnReturn } from '@/components/RefreshOnReturn';
import { requireViewer } from '@/lib/auth';
import { formatEventDate } from '@/lib/dates';
import type { EventDetail } from '@/lib/listViews';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';
import { orNotFound } from '../../orNotFound';

export const metadata: Metadata = { title: 'Event – Gift Registry' };

interface EventPageProps {
  params: Promise<{ id: string }>;
}

const countGifts = (count: number) => `${count} ${count === 1 ? 'gift' : 'gifts'}`;

function describeProgress({ itemCount, boughtCount }: EventDetail['people'][number]): string {
  if (itemCount === 0) return 'Nothing on this list yet';
  return `${countGifts(itemCount)}, ${boughtCount === 0 ? 'none' : boughtCount} bought`;
}

export default async function EventPage({ params }: EventPageProps) {
  const viewer = await requireViewer();
  const { id } = await params;
  const { event, myList, people } = await orNotFound(registry.getEvent(viewer.id, id));
  const date = formatEventDate(event.date);
  return (
    <AppShell nav={navFor(viewer)} current="/" wrap={event.wrap}>
      <RefreshOnReturn />
      <EventHeader
        wrap={event.wrap}
        title={event.name}
        subtitle={event.archived ? `${date} · Archived` : date}
        back={{ label: 'All events', href: '/' }}
      />
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        {myList && (
          <Link
            href={`/events/${event.id}/lists/${viewer.id}`}
            className="bg-accent text-on-accent mb-8 flex min-h-20 items-center justify-between gap-4 rounded-2xl px-5 py-4 hover:opacity-90"
          >
            <span>
              <span className="block text-xl font-bold">Your list</span>
              <span>{myList.itemCount === 0 ? 'Nothing here yet' : countGifts(myList.itemCount)}</span>
            </span>
            <Icon name="right" />
          </Link>
        )}
        {people.length === 0 ? (
          <p className="text-muted text-lg">Nobody else has a list for this event.</p>
        ) : (
          <>
            <h2 className="pb-2 text-xl font-bold">Shop for someone</h2>
            <ul className="divide-line border-line divide-y border-y">
              {people.map((person) => (
                <li key={person.id}>
                  <Link
                    href={`/events/${event.id}/lists/${person.id}`}
                    className="hover:bg-surface flex min-h-18 items-center justify-between gap-4 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold wrap-anywhere">{person.name}</span>
                      <span className="text-muted">{describeProgress(person)}</span>
                    </span>
                    <Icon name="right" className="text-muted size-5 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </AppShell>
  );
}
