import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { GiftTag } from '@/components/GiftTag';
import { WrappingPaper } from '@/components/WrappingPaper';
import { formatEventDate } from '@/lib/dates';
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
              <li key={event.name} data-wrap={event.wrap}>
                <Link
                  href="/design/event"
                  className="group relative flex min-h-64 items-end overflow-hidden rounded-3xl p-4 sm:min-h-72"
                >
                  <WrappingPaper wrap={event.wrap} />
                  <GiftTag className="w-full transition-transform group-hover:-translate-y-1">
                    <h2 className="text-2xl font-bold tracking-tight">{event.name}</h2>
                    <p>{formatEventDate(event.date)}</p>
                    <p className="text-muted">{event.detail}</p>
                  </GiftTag>
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </AppShell>
  );
}
