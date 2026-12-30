'use client';

import { useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { Icon } from '@/components/Icon';
import { ItemDetails } from '@/components/ItemDetails';
import { TextField } from '@/components/TextField';
import { useProtectedChange, type ProtectedChange } from '@/components/useProtectedChange';
import type { PurchaseNotice, ShopperItem } from '@/lib/listViews';
import { PRICE_ERROR } from '@/lib/messages';
import { formatCents, parsePrice } from '@/lib/money';
import { buyItemAction, setPricePaidAction, undoPurchaseAction } from './actions';

interface ShopperListProps {
  ownerName: string;
  /** Whose spending is added to yours, if anyone's. */
  partner: string | null;
  items: ShopperItem[];
  /** What you, and any partner, have paid for this person in this event. */
  spentCents: number;
  /** An archived event shows what happened, but nothing in it can change. */
  archived: boolean;
}

/** Someone else's list, where you can mark what you bought. */
export function ShopperList({ ownerName, partner, items, spentCents, archived }: ShopperListProps) {
  return (
    <>
      <div
        role="status"
        aria-label={partner ? `Spending on ${ownerName} by you and ${partner}` : `Your spending on ${ownerName}`}
        className="flex flex-wrap items-baseline justify-between gap-x-4 pb-4"
      >
        <span className="text-muted min-w-0 wrap-anywhere">
          {partner ? `You and ${partner} have spent on ${ownerName}` : `You’ve spent on ${ownerName}`}
        </span>
        <span className="text-3xl font-bold tracking-tight tabular-nums">{formatCents(spentCents)}</span>
      </div>
      <ul className="border-line divide-line divide-y border-t">
        {items.map((item) => (
          <li key={item.id} className="grid grid-cols-1 gap-3 py-5">
            <ItemDetails item={item} />
            <PurchaseControls item={item} ownerName={ownerName} partner={partner} archived={archived} />
          </li>
        ))}
      </ul>
    </>
  );
}

interface PurchaseControlsProps {
  item: ShopperItem;
  ownerName: string;
  partner: string | null;
  archived: boolean;
}

function PurchaseControls({ item, ownerName, partner, archived }: PurchaseControlsProps) {
  const change = useProtectedChange();
  const group = useRef<HTMLDivElement>(null);
  const { id, name, purchase } = item;

  /** The button that was tapped goes away, so keep the keyboard and screen reader here. */
  const stayHere = () => group.current?.focus();

  return (
    <div ref={group} role="group" aria-label={`Buying ${name}`} tabIndex={-1} className="grid grid-cols-1 gap-3 outline-none">
      {purchase.status === 'available' && !archived && (
        <button
          type="button"
          aria-label={`I bought this: ${name}`}
          disabled={change.busy}
          className={`${buttonStyles.primary} w-full sm:w-fit`}
          onClick={() => change.run({ change: () => buyItemAction(id), onSuccess: stayHere })}
        >
          I bought this
        </button>
      )}
      {purchase.status === 'bought-by-someone-else' && (
        <p className="text-muted flex min-h-11 items-center gap-2 font-semibold">
          <Icon name="check" /> Already bought
        </p>
      )}
      {purchase.status === 'bought-by-partner' && (
        <div className="text-muted grid grid-cols-1 gap-1">
          <p className="flex min-h-11 items-center gap-2 font-semibold">
            <Icon name="check" />
            <span className="min-w-0 wrap-anywhere">
              {partner} bought this
              {purchase.pricePaidCents === null ? ', with no price yet' : ` for ${formatCents(purchase.pricePaidCents)}`}
            </span>
          </p>
          <Notice notice={purchase.notice} ownerName={ownerName} buyer={partner ?? ''} />
        </div>
      )}
      {purchase.status === 'bought-by-you' && (
        <div className="bg-surface grid grid-cols-1 gap-3 rounded-2xl p-4">
          <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-2">
            <p className="text-accent flex items-center gap-2 font-semibold">
              <Icon name="check" />
              <span>{describeOwnPurchase(purchase.pricePaidCents, archived)}</span>
            </p>
            {!archived && (
              <button
                type="button"
                aria-label={`Undo buying ${name}`}
                disabled={change.busy}
                className={buttonStyles.quiet}
                onClick={() => change.run({ change: () => undoPurchaseAction(id), onSuccess: stayHere })}
              >
                Undo
              </button>
            )}
          </div>
          <Notice notice={purchase.notice} ownerName={ownerName} buyer="you" />
          {!archived && <PricePaid itemId={id} cents={purchase.pricePaidCents} change={change} />}
        </div>
      )}
      <ChangeStatus change={change} />
    </div>
  );
}

function describeOwnPurchase(cents: number | null, archived: boolean): string {
  return archived && cents !== null ? `You bought this for ${formatCents(cents)}` : 'You bought this';
}

interface NoticeProps {
  notice: PurchaseNotice;
  ownerName: string;
  buyer: string;
}

function Notice({ notice, ownerName, buyer }: NoticeProps) {
  if (!notice) return null;
  return (
    <p>
      {notice === 'changed'
        ? `${ownerName} changed this after ${buyer} bought it.`
        : `${ownerName} took this off the list after ${buyer} bought it.`}
    </p>
  );
}

interface PricePaidProps {
  itemId: string;
  cents: number | null;
  change: ProtectedChange;
}

function PricePaid({ itemId, cents, change }: PricePaidProps) {
  const [text, setText] = useState(cents === null ? '' : (cents / 100).toFixed(2));
  const [state, setState] = useState<'idle' | 'saved' | 'invalid'>('idle');

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const price = parsePrice(text);
        if (!price.valid) {
          setState('invalid');
          return;
        }
        void change.run({
          change: () => setPricePaidAction(itemId, price.cents),
          onSuccess: () => setState('saved'),
        });
      }}
    >
      <div className="min-w-40 flex-1 sm:max-w-60">
        <TextField
          label="Price you paid (optional)"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          error={state === 'invalid' ? PRICE_ERROR : undefined}
          onChange={(event) => {
            setText(event.target.value);
            setState('idle');
          }}
        />
      </div>
      <button type="submit" disabled={change.busy} className={`${buttonStyles.secondary}`}>
        {state === 'saved' ? 'Saved' : 'Save price'}
      </button>
    </form>
  );
}
