import { AppShell } from '@/components/AppShell';
import { OwnerList } from '@/components/OwnerList';
import { EventHeader } from '../EventHeader';
import { myItems, nav } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

export default function MyListSample() {
  requireDesignPreview();
  return (
    <AppShell nav={nav} current="/design/events" wrap="pine">
      <EventHeader
        wrap="pine"
        title="Your list"
        subtitle="We’ll never show you what’s been bought."
        back={{ label: 'Christmas 2027', href: '/design/event' }}
      />
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <OwnerList initialItems={myItems} />
      </div>
    </AppShell>
  );
}
