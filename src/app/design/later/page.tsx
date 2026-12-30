import { AppShell } from '@/components/AppShell';
import { nav } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

interface LaterPageProps {
  searchParams: Promise<{ section?: string }>;
}

export default async function LaterSample({ searchParams }: LaterPageProps) {
  requireDesignPreview();
  const isAdmin = (await searchParams).section === 'admin';
  return (
    <AppShell nav={nav} current={`/design/later?section=${isAdmin ? 'admin' : 'account'}`}>
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <h1 className="pt-4 text-4xl font-bold tracking-tight">{isAdmin ? 'Admin' : 'Account'}</h1>
        <p className="text-muted mt-2 text-lg">
          {isAdmin
            ? 'People, events and backups will be managed here, using the same buttons, lists and forms as the other screens.'
            : 'Your name, passkeys and signed-in devices will be here.'}
        </p>
      </div>
    </AppShell>
  );
}
