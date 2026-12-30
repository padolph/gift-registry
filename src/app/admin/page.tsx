import type { Metadata } from 'next';
import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { buttonStyles } from '@/components/buttonStyles';
import { Icon } from '@/components/Icon';
import { admin, type Person } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import { formatEventDate } from '@/lib/dates';
import { navFor } from '@/lib/navigation';
import { registry } from '@/lib/registry';

export const metadata: Metadata = { title: 'Admin – Gift Registry' };

const STATUS = new Map<Person['status'], string>([
  ['joined', 'Joined'],
  ['invited', 'Invited, hasn’t joined yet'],
  ['needs-link', 'Needs a new link to sign in'],
  ['off', 'Turned off'],
]);

interface RowProps {
  href: string;
  title: string;
  detail: string;
}

function Row({ href, title, detail }: RowProps) {
  return (
    <li>
      <Link href={href} className="hover:bg-surface -mx-3 flex min-h-16 items-center gap-4 rounded-xl px-3 py-2.5">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold wrap-anywhere">{title}</span>
          <span className="text-muted block text-sm">{detail}</span>
        </span>
        <Icon name="right" className="text-muted size-5" />
      </Link>
    </li>
  );
}

interface SectionProps {
  title: string;
  addHref: string;
  addLabel: string;
  children: React.ReactNode;
}

function Section({ title, addHref, addLabel, children }: SectionProps) {
  const id = title.toLowerCase();
  return (
    <section aria-labelledby={id} className="mt-6 first-of-type:mt-2">
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id={id} className="text-2xl font-bold tracking-tight">
          {title}
        </h2>
        <Link href={addHref} className={buttonStyles.quiet}>
          <Icon name="plus" /> {addLabel}
        </Link>
      </div>
      {children}
    </section>
  );
}

export default async function AdminHomePage() {
  const viewer = await requireAdminViewer();
  const [people, events] = await Promise.all([admin.listPeople(viewer), registry.listEvents(viewer.id)]);
  return (
    <AppShell nav={navFor(viewer)} current="/admin">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="pt-4 pb-3 text-4xl font-bold tracking-tight">Admin</h1>
        <Section title="Events" addHref="/admin/events/new" addLabel="Add an event">
          {events.length === 0 && <p className="text-muted mt-1">No events yet. Add one so people can start their lists.</p>}
          <ul className="divide-line mt-1 divide-y">
            {events.map(({ id, name, date, archived }) => (
              <Row
                key={id}
                href={`/admin/events/${id}`}
                title={name}
                detail={`${formatEventDate(date)}${archived ? ' · Archived' : ''}`}
              />
            ))}
          </ul>
        </Section>
        <Section title="People" addHref="/admin/people/new" addLabel="Add a person">
          <ul className="divide-line mt-1 divide-y">
            {people.map(({ id, name, isAdmin, status, partner }) => (
              <Row
                key={id}
                href={`/admin/people/${id}`}
                title={id === viewer.id ? `${name} (you)` : name}
                detail={`${isAdmin ? 'Admin · ' : ''}${STATUS.get(status)}${partner ? ` · Shares spending with ${partner.name}` : ''}`}
              />
            ))}
          </ul>
        </Section>
        <section aria-labelledby="backup" className="mt-6">
          <h2 id="backup" className="text-2xl font-bold tracking-tight">
            Backup
          </h2>
          <ul className="mt-1">
            <Row href="/admin/backup" title="Back up or restore" detail="Download everything in one encrypted file" />
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
