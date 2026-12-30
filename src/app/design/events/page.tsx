import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { EventCard } from '@/components/EventCard';
import { events, nav } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

export default function EventsSample() {
  requireDesignPreview();
  return (
    <AppShell nav={nav} current="/design/events">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <h1 className="pt-4 pb-5 text-4xl font-bold tracking-tight">Coming up</h1>
        <ul className="grid gap-5 sm:grid-cols-2">
          {events
            .toSorted((a, b) => a.date.localeCompare(b.date))
            .map((event) => (
              <li key={event.name}>
                <Link href="/design/event" className="block rounded-3xl">
                  <EventCard name={event.name} date={event.date} wrap={event.wrap} detail={event.detail} />
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </AppShell>
  );
}
