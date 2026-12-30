import { AppShell } from '@/components/AppShell';
import { EventCard } from '@/components/EventCard';
import { requireViewer } from '@/lib/auth';
import type { EventListing } from '@/lib/listViews';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';

function describeLists({ listOwners }: EventListing): string {
  if (listOwners === 'everyone') return 'Everyone has a list';
  return listOwners.length > 0 ? `Lists for ${new Intl.ListFormat('en-US').format(listOwners)}` : 'No lists yet';
}

export default async function EventsPage() {
  const viewer = await requireViewer();
  const events = await registry.listEvents(viewer.id);
  const upcoming = events.filter((event) => !event.archived);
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
                <EventCard name={event.name} date={event.date} wrap={event.wrap} detail={describeLists(event)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
