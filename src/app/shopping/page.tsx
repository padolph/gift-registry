import type { Metadata } from 'next';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { requireViewer } from '@/lib/auth';
import type { PurchaseNotice, ShoppingEvent } from '@/lib/listViews';
import { formatCents } from '@/lib/money';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';

export const metadata: Metadata = { title: 'Your shopping – Gift Registry' };

function describeNotice(notice: NonNullable<PurchaseNotice>): string {
  return notice === 'changed' ? 'Changed since you bought it' : 'Taken off the list since you bought it';
}

export default async function ShoppingPage() {
  const viewer = await requireViewer();
  const shopping = await registry.getShopping(viewer.id);
  return (
    <AppShell nav={navFor(viewer)} current="/shopping">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="pt-4 text-4xl font-bold tracking-tight">Your shopping</h1>
        <p className="text-muted mt-1 text-lg">Only you can see this page.</p>
        {shopping.length === 0 && (
          <p className="text-muted pt-8 text-lg">
            Nothing yet. Open someone’s list and tap “I bought this” to keep track of it here.
          </p>
        )}
        {shopping.map((entry) => (
          <EventShopping key={entry.event.id} {...entry} />
        ))}
      </div>
    </AppShell>
  );
}

function EventShopping({ event, totalCents, people }: ShoppingEvent) {
  return (
    <section data-wrap={event.wrap} aria-label={event.name} className="pt-8">
      <div className="bg-accent text-on-accent flex items-baseline justify-between gap-4 rounded-2xl px-5 py-4">
        <h2 className="min-w-0 text-xl font-bold wrap-anywhere">
          {event.name}
          {event.archived && <span className="font-normal"> (archived)</span>}
        </h2>
        <span className="text-2xl font-bold tabular-nums">{formatCents(totalCents)}</span>
      </div>
      <ul className="divide-line divide-y">
        {people.map((person) => (
          <li key={person.id} className="py-4">
            <div className="flex items-baseline justify-between gap-4 text-lg font-semibold">
              <h3 className="min-w-0 wrap-anywhere">
                {person.hasList ? (
                  <Link
                    href={`/events/${event.id}/lists/${person.id}`}
                    className="text-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    {person.name}
                  </Link>
                ) : (
                  person.name
                )}
              </h3>
              <span className="tabular-nums">{formatCents(person.totalCents)}</span>
            </div>
            <ul className="text-muted grid gap-1">
              {person.gifts.map((gift) => (
                <li key={gift.itemId} className="flex justify-between gap-4">
                  <span className="min-w-0 wrap-anywhere">
                    {gift.name}
                    {gift.notice && <span className="text-foreground block text-sm">{describeNotice(gift.notice)}</span>}
                  </span>
                  <span className="tabular-nums">
                    {gift.pricePaidCents === null ? 'No price' : formatCents(gift.pricePaidCents)}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
