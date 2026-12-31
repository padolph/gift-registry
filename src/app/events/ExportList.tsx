'use client';

import { buttonStyles } from '@/components/buttonStyles';
import { useCopy } from '@/components/useCopy';
import { writeListFile } from '@/lib/giftList/listFile';
import type { OwnerItem } from '@/lib/listViews';
import { saveFile, today } from '@/lib/saveFile';

interface ExportListProps {
  items: OwnerItem[];
}

/** Your own list as a file. It has no purchase information to include, by design. */
export function ExportList({ items }: ExportListProps) {
  const { copied, copy, clear } = useCopy();

  if (items.length === 0) return <p className="text-muted">Your list is empty, so there’s nothing to export.</p>;

  function download() {
    saveFile(new Blob([writeListFile(items)], { type: 'application/json' }), `gift-list-${today()}.json`);
    clear();
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonStyles.secondary} onClick={download}>
          Download list
        </button>
        <button type="button" className={buttonStyles.secondary} onClick={() => copy(writeListFile(items))}>
          Copy list
        </button>
      </div>
      <p role="status" className="pt-2 empty:hidden">
        {copied === 'yes' && 'Copied. You can paste it into another event’s import page.'}
        {copied === 'failed' && 'Your browser didn’t allow copying. Download the list instead.'}
      </p>
    </>
  );
}
