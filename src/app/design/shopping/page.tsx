import { AppShell } from '@/components/AppShell';
import { formatCents } from '@/lib/money';
import { nav, shopping } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

export default function ShoppingSample() {
  requireDesignPreview();
  return (
    <AppShell nav={nav} current="/design/shopping">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="pt-4 text-4xl font-bold tracking-tight">Your shopping</h1>
        <p className="text-muted mt-1 text-lg">Only you can see this page.</p>
        {shopping.map(({ event, wrap, people }) => (
          <section key={event} data-wrap={wrap} aria-label={event} className="pt-8">
            <div className="flex items-baseline justify-between gap-4 rounded-2xl bg-(--accent) px-5 py-4 text-on-accent">
              <h2 className="text-xl font-bold">{event}</h2>
              <span className="text-2xl font-bold tabular-nums">
                {formatCents(people.reduce((sum, person) => sum + person.totalCents, 0))}
              </span>
            </div>
            <ul className="divide-line divide-y">
              {people.map((person) => (
                <li key={person.name} className="py-4">
                  <div className="flex items-baseline justify-between gap-4 text-lg font-semibold">
                    <h3>{person.name}</h3>
                    <span className="tabular-nums">{formatCents(person.totalCents)}</span>
                  </div>
                  <ul className="text-muted">
                    {person.gifts.map(([name, cents]) => (
                      <li key={name} className="flex justify-between gap-4">
                        <span>{name}</span>
                        <span className="tabular-nums">{formatCents(cents)}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
