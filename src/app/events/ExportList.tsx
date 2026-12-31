'use client';

import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { writeListFile } from '@/lib/giftList/listFile';
import type { OwnerItem } from '@/lib/listViews';
import { saveFile, today } from '@/lib/saveFile';

interface ExportListProps {
  items: OwnerItem[];
}

/** Your own list as a file. It has no purchase information to include, by design. */
export function ExportList({ items }: ExportListProps) {
  const [message, setMessage] = useState('');

  if (items.length === 0) return <p className="text-muted">Your list is empty, so there’s nothing to export.</p>;

  async function copy() {
    try {
      await navigator.clipboard.writeText(writeListFile(items));
      setMessage('Copied. You can paste it into another event’s import page.');
    } catch {
      setMessage('Your browser didn’t allow copying. Download the list instead.');
    }
  }

  function download() {
    saveFile(new Blob([writeListFile(items)], { type: 'application/json' }), `gift-list-${today()}.json`);
    setMessage('');
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonStyles.secondary} onClick={download}>
          Download list
        </button>
        <button type="button" className={buttonStyles.secondary} onClick={copy}>
          Copy list
        </button>
      </div>
      <p role="status" className="pt-2 empty:hidden">
        {message}
      </p>
    </>
  );
}
