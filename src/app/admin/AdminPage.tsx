import { AppShell } from '@/components/AppShell';
import { BackLink } from '@/components/BackLink';
import { navFor } from '@/lib/navigation';
import type { Wrap } from '@/lib/wraps';

interface AdminPageProps {
  title: string;
  wrap?: Wrap;
  children: React.ReactNode;
}

/** The frame around one person or event. The page itself must check for an admin first. */
export function AdminPage({ title, wrap, children }: AdminPageProps) {
  return (
    <AppShell nav={navFor({ isAdmin: true })} current="/admin" wrap={wrap}>
      <div className="mx-auto max-w-2xl px-5 sm:px-8">
        <BackLink href="/admin">Admin</BackLink>
        <h1 className="pb-5 text-4xl font-bold tracking-tight wrap-anywhere">{title}</h1>
        {children}
      </div>
    </AppShell>
  );
}
