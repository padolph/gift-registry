import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { EventCard } from '@/components/EventCard';
import { Icon } from '@/components/Icon';
import { requireViewer } from '@/lib/auth';
import { formatEventDate } from '@/lib/dates';
import type { EventListing } from '@/lib/listViews';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';

function describeLists({ listOwners }: EventListing): string {
  if (listOwners === 'everyone') return 'Everyone has a list';
  if (listOwners.length === 0) return 'No lists yet';
  return `${listOwners.length === 1 ? 'List' : 'Lists'} for ${new Intl.ListFormat('en-US').format(listOwners)}`;
}

export default async function EventsPage() {
  const viewer = await requireViewer();
  const events = await registry.listEvents(viewer.id);
  const upcoming = events.filter((event) => !event.archived);
  const archived = events.filter((event) => event.archived).reverse();
  return (
    <AppShell nav={navFor(viewer)} current="/">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <h1 className="pt-4 pb-5 text-4xl font-bold tracking-tight">Coming up</h1>
        {upcoming.length === 0 ? (
          <p className="text-muted text-lg">No events yet. When your family’s admin adds one, it will show up here.</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2">
            {upcoming.map((event) => (
              <li key={event.id}>
                <Link href={`/events/${event.id}`} className="block rounded-3xl">
                  <EventCard name={event.name} date={event.date} wrap={event.wrap} detail={describeLists(event)} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {archived.length > 0 && (
          <section aria-labelledby="archived" className="max-w-3xl pt-10">
            <h2 id="archived" className="pb-2 text-xl font-bold">
              Archived
            </h2>
            <ul className="divide-line border-line divide-y border-y">
              {archived.map((event) => (
                <li key={event.id}>
                  <Link
                    href={`/events/${event.id}`}
                    className="hover:bg-surface flex min-h-18 items-center justify-between gap-4 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block text-lg font-semibold wrap-anywhere">{event.name}</span>
                      <span className="text-muted">{formatEventDate(event.date)}</span>
                    </span>
                    <Icon name="right" className="text-muted size-5 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
