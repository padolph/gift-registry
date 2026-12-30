import { AppShell } from '@/components/AppShell';
import { ShopperList } from '@/components/ShopperList';
import { EventHeader } from '@/components/EventHeader';
import { nav, norasItems } from '../sampleData';
import { requireDesignPreview } from '../requireDesignPreview';

export default function ListSample() {
  requireDesignPreview();
  return (
    <AppShell nav={nav} current="/design/events" wrap="pine">
      <EventHeader
        wrap="pine"
        title="Nora’s list"
        subtitle="Nora can’t see what’s been bought."
        back={{ label: 'Christmas 2027', href: '/design/event' }}
      />
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <ShopperList ownerName="Nora" initialItems={norasItems} />
      </div>
    </AppShell>
  );
}
