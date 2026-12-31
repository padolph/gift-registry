'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { TextAreaField, TextField } from '@/components/TextField';
import { MAX_CHARACTERS, readListFile, type ReadResult } from '@/lib/giftList/listFile';
import type { ItemInput } from '@/lib/itemInput';
import { AiInstructions } from './AiInstructions';
import { countGifts, ReviewImport } from './ReviewImport';

interface ImportListProps {
  eventId: string;
  listHref: string;
  /** What's on the list now, to find repeats. */
  items: ItemInput[];
}

type ReadList = Extract<ReadResult, { success: true }>;

/** Importing always takes two steps: see what's in the text, then add the gifts you choose. */
export function ImportList({ eventId, listHref, items }: ImportListProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [found, setFound] = useState<ReadList | null>(null);
  const [added, setAdded] = useState<number | null>(null);
  const form = useRef<HTMLFormElement>(null);

  function read(value: string) {
    const result = readListFile(value);
    if (result.success) {
      setError(undefined);
      setFound(result);
      return;
    }
    setError(result.error);
    form.current?.querySelector('textarea')?.focus();
  }

  async function readFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Lets the same file be chosen again after it's been corrected.
    input.value = '';
    if (!file) return;
    // A file this size can't be a list, so don't load it.
    const content = file.size > MAX_CHARACTERS * 4 ? null : await file.text().catch(() => null);
    if (content === null) {
      setError('This file couldn’t be read. Try another one, or paste the list instead.');
      return;
    }
    setText(content);
    read(content);
  }

  if (added !== null) return <Added count={added} listHref={listHref} />;
  if (found) {
    return <ReviewImport eventId={eventId} items={items} {...found} onAdded={setAdded} onBack={() => setFound(null)} />;
  }
  return (
    <form
      ref={form}
      noValidate
      className="grid grid-cols-1 gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        read(text);
      }}
    >
      <AiInstructions names={items.map(({ name }) => name)} />
      <TextAreaField
        label="List to import"
        rows={3}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={text}
        error={error}
        onChange={(event) => setText(event.target.value)}
      />
      <TextField
        label="Or choose a file"
        type="file"
        accept=".json,.txt,application/json,text/plain"
        onChange={(event) => void readFile(event.currentTarget)}
      />
      <button type="submit" className={`${buttonStyles.primary} w-full sm:w-fit`}>
        Review gifts
      </button>
    </form>
  );
}

function Added({ count, listHref }: { count: number; listHref: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="bg-surface grid justify-items-start gap-3 rounded-2xl p-5">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
        {countGifts(count)} added
      </h3>
      <p>They’re at the end of your list, where you can edit, reorder or remove them.</p>
      <Link href={listHref} className={buttonStyles.primary}>
        See your list
      </Link>
    </div>
  );
}
