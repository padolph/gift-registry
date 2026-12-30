'use client';

import { useState } from 'react';
import type { Purchase, ShopperItem } from '@/lib/listViews';
import { PRICE_ERROR } from '@/lib/messages';
import { formatCents, parsePrice } from '@/lib/money';
import { buttonStyles } from './buttonStyles';
import { Icon } from './Icon';
import { ItemDetails } from './ItemDetails';
import { TextField } from './TextField';

interface ShopperListProps {
  ownerName: string;
  initialItems: ShopperItem[];
}

/** Someone else's list, where you can mark what you bought. */
export function ShopperList({ ownerName, initialItems }: ShopperListProps) {
  const [items, setItems] = useState(initialItems);

  const spentCents = items.reduce(
    (sum, { purchase }) => sum + (purchase.status === 'bought-by-you' ? (purchase.pricePaidCents ?? 0) : 0),
    0,
  );

  function setPurchase(id: string, purchase: Purchase) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, purchase } : item)));
  }

  return (
    <>
      <div
        role="status"
        aria-label={`Your spending on ${ownerName}`}
        className="flex items-baseline justify-between gap-4 pb-4"
      >
        <span className="text-muted">You’ve spent on {ownerName}</span>
        <span className="text-3xl font-bold tracking-tight tabular-nums">{formatCents(spentCents)}</span>
      </div>
      <ul className="border-line divide-line divide-y border-t">
        {items.map((item) => (
          <li key={item.id} className="grid gap-3 py-5">
            <ItemDetails item={item} />
            <PurchaseControls
              item={item}
              ownerName={ownerName}
              onChange={(purchase) => setPurchase(item.id, purchase)}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

interface PurchaseControlsProps {
  item: ShopperItem;
  ownerName: string;
  onChange: (purchase: Purchase) => void;
}

function PurchaseControls({ item, ownerName, onChange }: PurchaseControlsProps) {
  const { purchase } = item;

  if (purchase.status === 'available') {
    return (
      <button
        type="button"
        aria-label={`I bought this: ${item.name}`}
        className={`${buttonStyles.primary} w-full sm:w-fit`}
        onClick={() => onChange({ status: 'bought-by-you', pricePaidCents: null, notice: null })}
      >
        I bought this
      </button>
    );
  }

  if (purchase.status === 'bought-by-someone-else') {
    return (
      <p className="text-muted flex min-h-11 items-center gap-2 font-semibold">
        <Icon name="check" /> Already bought
      </p>
    );
  }

  return (
    <div className="bg-surface grid gap-3 rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-accent flex items-center gap-2 font-semibold">
          <Icon name="check" /> You bought this
        </p>
        <button
          type="button"
          aria-label={`Undo buying ${item.name}`}
          className={buttonStyles.quiet}
          onClick={() => onChange({ status: 'available' })}
        >
          Undo
        </button>
      </div>
      {purchase.notice && (
        <p>
          {purchase.notice === 'changed'
            ? `${ownerName} changed this after you bought it.`
            : `${ownerName} took this off the list after you bought it.`}
        </p>
      )}
      <PricePaid
        cents={purchase.pricePaidCents}
        onSave={(pricePaidCents) => onChange({ ...purchase, pricePaidCents })}
      />
    </div>
  );
}

interface PricePaidProps {
  cents: number | null;
  onSave: (cents: number | null) => void;
}

function PricePaid({ cents, onSave }: PricePaidProps) {
  const [text, setText] = useState(cents === null ? '' : (cents / 100).toFixed(2));
  const [state, setState] = useState<'idle' | 'saved' | 'invalid'>('idle');

  return (
    <form
      noValidate
      className="flex items-start gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const price = parsePrice(text);
        setState(price.valid ? 'saved' : 'invalid');
        if (price.valid) onSave(price.cents);
      }}
    >
      <div className="flex-1 sm:max-w-60">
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
      <button type="submit" className={`${buttonStyles.secondary} mt-7.5`}>
        {state === 'saved' ? 'Saved' : 'Save price'}
      </button>
    </form>
  );
}
