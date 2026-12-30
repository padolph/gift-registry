import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { Icon } from '@/components/Icon';
import { EventHeader } from '@/components/EventHeader';
import { myItems, nav, people } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

function progress({ gifts, bought }: { gifts: number; bought: number }): string {
  if (gifts === 0) return 'Nothing on this list yet';
  return `${gifts} gifts, ${bought === 0 ? 'none' : bought} bought`;
}

export default function EventSample() {
  requireDesignPreview();
  return (
    <AppShell nav={nav} current="/design/events" wrap="pine">
      <EventHeader
        wrap="pine"
        title="Christmas 2027"
        subtitle="Saturday, December 25, 2027"
        back={{ label: 'All events', href: '/design/events' }}
      />
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <Link
          href="/design/later?section=your-list"
          className="bg-accent text-on-accent flex min-h-20 items-center justify-between gap-4 rounded-2xl px-5 py-4 hover:opacity-90"
        >
          <span>
            <span className="block text-xl font-bold">Your list</span>
            <span>{myItems.length} gifts</span>
          </span>
          <Icon name="right" />
        </Link>
        <h2 className="pt-8 pb-2 text-xl font-bold">Shop for someone</h2>
        <ul className="divide-line border-line divide-y border-y">
          {people.map((person) => (
            <li key={person.name}>
              <Link href="/design/list" className="hover:bg-surface flex min-h-18 items-center justify-between gap-4 py-3">
                <span>
                  <span className="block text-lg font-semibold">{person.name}</span>
                  <span className="text-muted">{progress(person)}</span>
                </span>
                <Icon name="right" className="text-muted size-5" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
