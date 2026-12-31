'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { TextWithLinks } from '@/components/ShortLink';
import { useProtectedChange } from '@/components/useProtectedChange';
import { findMatches, type Match } from '@/lib/giftList/duplicates';
import type { ImportedGift } from '@/lib/giftList/listFile';
import type { ItemInput } from '@/lib/itemInput';
import { formatCents } from '@/lib/money';
import { addItemsAction } from './actions';

interface ReviewImportProps {
  eventId: string;
  items: ItemInput[];
  gifts: ImportedGift[];
  skipped: string[];
  onAdded: (count: number) => void;
  onBack: () => void;
}

interface ReviewedGift extends ImportedGift {
  /** Its place in the import, which decides the order on the list. */
  index: number;
  match: Match | null;
}

/**
 * People rarely ask for the same thing twice in one document, so a gift that only looks
 * like another one there is kept. Leaving it out could go unnoticed.
 */
const startsTicked = ({ match }: ReviewedGift): boolean => !match || (match.kind === 'similar' && match.where === 'import');

export const countGifts = (count: number) => `${count} ${count === 1 ? 'gift' : 'gifts'}`;

/** The gifts that need a decision come first. */
const GROUPS: { title: string; hint?: string; has: (match: Match | null) => boolean }[] = [
  {
    title: 'Might be a repeat',
    hint: 'Compare each pair, and tick only the ones you want to add.',
    has: (match) => match?.kind === 'similar',
  },
  { title: 'New', has: (match) => match === null },
  { title: 'Already on your list', has: (match) => match?.kind === 'same' && match.where === 'list' },
  { title: 'Already in this import', has: (match) => match?.kind === 'same' && match.where === 'import' },
];

/** Nothing is saved until the person has seen every gift and chosen which ones to add. */
export function ReviewImport({ eventId, items, gifts, skipped, onAdded, onBack }: ReviewImportProps) {
  const change = useProtectedChange();
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewed = useMemo<ReviewedGift[]>(() => {
    const matches = findMatches(items, gifts.map(({ item }) => item));
    return gifts.map((gift, index) => ({ ...gift, index, match: matches.at(index) ?? null }));
  }, [items, gifts]);
  const [chosen, setChosen] = useState(() => new Set(reviewed.filter(startsTicked).map(({ index }) => index)));
  useEffect(() => heading.current?.focus(), []);

  function toggle(index: number) {
    const next = new Set(chosen);
    if (!next.delete(index)) next.add(index);
    setChosen(next);
  }

  function add() {
    const inputs = reviewed.filter(({ index }) => chosen.has(index)).map(({ item }) => item);
    void change.run({ change: () => addItemsAction(eventId, inputs), onSuccess: () => onAdded(inputs.length) });
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-bold outline-none">
        Review {countGifts(gifts.length)}
      </h3>
      {skipped.length > 0 && (
        <ul className="text-danger font-medium">
          {skipped.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {GROUPS.map(({ title, hint, has }) => (
        <GiftGroup key={title} title={title} hint={hint} gifts={reviewed.filter(({ match }) => has(match))} chosen={chosen} onToggle={toggle} />
      ))}
      <ChangeStatus change={change} />
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={change.busy || chosen.size === 0} className={buttonStyles.primary} onClick={add}>
          Add {countGifts(chosen.size)}
        </button>
        <button type="button" disabled={change.busy} className={buttonStyles.secondary} onClick={onBack}>
          Back
        </button>
      </div>
    </div>
  );
}

interface GiftGroupProps {
  title: string;
  hint: string | undefined;
  gifts: ReviewedGift[];
  chosen: Set<number>;
  onToggle: (index: number) => void;
}

function GiftGroup({ title, hint, gifts, chosen, onToggle }: GiftGroupProps) {
  const id = useId();
  if (gifts.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <h4 id={id} className="font-bold">
        {title}
      </h4>
      {hint && <p className="text-muted text-sm">{hint}</p>}
      <ul className="divide-line border-line mt-1 divide-y border-y">
        {gifts.map(({ index, item, notes, match }) => (
          <li key={index} className="py-1.5">
            <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
              <input type="checkbox" checked={chosen.has(index)} onChange={() => onToggle(index)} className="accent-accent mt-0.5 size-5 shrink-0" />
              <span className="min-w-0 font-semibold wrap-anywhere">{item.name}</span>
            </label>
            <div className="-mt-1.5 grid grid-cols-1 gap-1 pb-1.5 pl-8 empty:hidden">
              <GiftFields item={item} />
              {notes.map((note) => (
                <p key={note} className="text-danger text-sm font-medium wrap-anywhere">
                  {note}
                </p>
              ))}
              {match && differ(item, match.item) && (
                <div className="bg-surface my-1 rounded-xl p-3">
                  <p className="text-sm font-semibold">{match.where === 'list' ? 'On your list now:' : 'Earlier in this import:'}</p>
                  <p className="font-semibold wrap-anywhere">{match.item.name}</p>
                  <GiftFields item={match.item} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const differ = (a: ItemInput, b: ItemInput): boolean =>
  a.name !== b.name || a.description !== b.description || a.link !== b.link || a.priceCents !== b.priceCents || a.comment !== b.comment;

/** Everything but the name. It shows where a link goes, because someone else may have written it. */
function GiftFields({ item }: { item: ItemInput }) {
  const site = item.link && new URL(item.link).host.replace(/^www\./, '');
  const facts = [item.priceCents === null ? null : formatCents(item.priceCents), site].filter((fact) => fact !== null);
  return (
    <>
      {item.description && <p className="text-muted wrap-anywhere">{item.description}</p>}
      {facts.length > 0 && (
        <p className="flex flex-wrap gap-x-3 text-sm">
          {facts.map((fact) => (
            <span key={fact} className="wrap-anywhere">
              {fact}
            </span>
          ))}
        </p>
      )}
      {item.comment && (
        <p className="text-sm wrap-anywhere whitespace-pre-line">
          “<TextWithLinks text={item.comment} about={`in the comment about ${item.name}`} />”
        </p>
      )}
    </>
  );
}
