'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { Icon } from '@/components/Icon';
import { ItemDetails } from '@/components/ItemDetails';
import { TextField } from '@/components/TextField';
import { useProtectedChange, type ProtectedChange } from '@/components/useProtectedChange';
import type { CashGift, PurchaseNotice, ShopperItem } from '@/lib/listViews';
import { PRICE_ERROR } from '@/lib/messages';
import { formatCents, parsePrice } from '@/lib/money';
import { buyItemAction, setPricePaidAction, undoPurchaseAction } from './actions';
import { CashGiftDetails, CashGiftRow } from './CashGifts';

interface ShopperListProps {
  eventId: string;
  owner: { id: string; name: string };
  /** Whose spending is added to yours, if anyone's. */
  partner: string | null;
  items: ShopperItem[];
  cash: { yours: CashGift | null; partners: CashGift | null };
  /** What you, and any partner, have paid for or given this person in this event. */
  spentCents: number;
  /** An archived event shows what happened, but nothing in it can change. */
  archived: boolean;
}

/** Someone else's list, where you can mark what you bought. */
export function ShopperList({ eventId, owner, partner, items, cash, spentCents, archived }: ShopperListProps) {
  return (
    <>
      <div
        role="status"
        aria-label={partner ? `Spending on ${owner.name} by you and ${partner}` : `Your spending on ${owner.name}`}
        className="flex flex-wrap items-baseline justify-between gap-x-4 pb-3"
      >
        <span className="text-muted min-w-0 text-sm wrap-anywhere sm:text-base">
          {partner ? `You and ${partner} have spent on ${owner.name}` : `You’ve spent on ${owner.name}`}
        </span>
        <span className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">{formatCents(spentCents)}</span>
      </div>
      {items.length === 0 && <p className="border-line text-muted border-t py-3 text-lg">Nothing on this list yet.</p>}
      <ul className="border-line divide-line divide-y border-t">
        {items.map((item) => (
          <li key={item.id} className="py-3">
            <ShopperRow item={item} ownerName={owner.name} partner={partner} archived={archived} />
          </li>
        ))}
        {cash.partners && (
          <li className="py-3">
            <CashGiftDetails gift={cash.partners} from={partner ?? undefined} />
          </li>
        )}
        {(cash.yours || !archived) && (
          <li className="py-3">
            <CashGiftRow eventId={eventId} owner={owner} partner={partner} gift={cash.yours} archived={archived} />
          </li>
        )}
      </ul>
    </>
  );
}

interface ShopperRowProps {
  item: ShopperItem;
  ownerName: string;
  partner: string | null;
  archived: boolean;
}

function ShopperRow({ item, ownerName, partner, archived }: ShopperRowProps) {
  const change = useProtectedChange();
  const [pricing, setPricing] = useState<'closed' | 'just-bought' | 'asked'>('closed');
  const group = useRef<HTMLDivElement>(null);
  const { id, name, purchase } = item;

  /** The button that was tapped goes away, so keep the keyboard and screen reader here. */
  const stayHere = () => group.current?.focus();
  const closePrice = () => {
    setPricing('closed');
    stayHere();
  };

  return (
    <div ref={group} role="group" aria-label={`Buying ${name}`} tabIndex={-1} className="grid grid-cols-1 gap-1 outline-none">
      <ItemDetails item={item}>
        {purchase.status === 'available' && !archived && (
          <button
            type="button"
            aria-label={`Mark as bought: ${name}`}
            disabled={change.busy}
            className={buttonStyles.primary}
            onClick={() =>
              change.run({
                change: () => buyItemAction(id),
                onSuccess: () => {
                  setPricing('just-bought');
                  stayHere();
                },
              })
            }
          >
            Mark as bought
          </button>
        )}
        {purchase.status === 'bought-by-someone-else' && (
          <p className="text-muted flex items-center gap-1.5 font-semibold">
            <Icon name="check" /> Already bought
          </p>
        )}
      </ItemDetails>
      {purchase.status === 'bought-by-partner' && (
        <>
          <p className="text-muted flex items-center gap-1.5 font-semibold">
            <Icon name="check" />
            <span className="min-w-0 wrap-anywhere">
              {partner} bought this
              {purchase.pricePaidCents === null ? ', with no price yet' : ` for ${formatCents(purchase.pricePaidCents)}`}
            </span>
          </p>
          <Notice notice={purchase.notice} ownerName={ownerName} buyer={partner ?? ''} />
        </>
      )}
      {purchase.status === 'bought-by-you' && (
        <>
          <div className="-my-1.5 flex flex-wrap items-center justify-between gap-x-2">
            <p className="text-accent flex items-center gap-1.5 font-semibold">
              <Icon name="check" />
              <span>
                {purchase.pricePaidCents === null ? 'You bought this' : `You paid ${formatCents(purchase.pricePaidCents)}`}
              </span>
            </p>
            {!archived && (
              <div className="-mr-3 ml-auto flex">
                {pricing === 'closed' && (
                  <button
                    type="button"
                    aria-label={`${purchase.pricePaidCents === null ? 'Add' : 'Edit'} price for ${name}`}
                    disabled={change.busy}
                    className={buttonStyles.quiet}
                    onClick={() => setPricing('asked')}
                  >
                    {purchase.pricePaidCents === null ? 'Add price' : 'Edit price'}
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Undo buying ${name}`}
                  disabled={change.busy}
                  className={buttonStyles.quiet}
                  onClick={() => change.run({ change: () => undoPurchaseAction(id), onSuccess: closePrice })}
                >
                  Undo
                </button>
              </div>
            )}
          </div>
          <Notice notice={purchase.notice} ownerName={ownerName} buyer="you" />
          {!archived && pricing !== 'closed' && (
            <PricePaid
              itemId={id}
              cents={purchase.pricePaidCents}
              // Right after buying, a phone's keyboard shouldn't pop up unasked.
              takeFocus={pricing === 'asked'}
              change={change}
              onClose={closePrice}
            />
          )}
        </>
      )}
      <ChangeStatus change={change} />
    </div>
  );
}

interface NoticeProps {
  notice: PurchaseNotice;
  ownerName: string;
  buyer: string;
}

function Notice({ notice, ownerName, buyer }: NoticeProps) {
  if (!notice) return null;
  return (
    <p className="text-sm">
      {notice === 'changed'
        ? `${ownerName} changed this after ${buyer} bought it.`
        : `${ownerName} took this off the list after ${buyer} bought it.`}
    </p>
  );
}

interface PricePaidProps {
  itemId: string;
  cents: number | null;
  takeFocus: boolean;
  change: ProtectedChange;
  onClose: () => void;
}

function PricePaid({ itemId, cents, takeFocus, change, onClose }: PricePaidProps) {
  const [text, setText] = useState(cents === null ? '' : (cents / 100).toFixed(2));
  const [invalid, setInvalid] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (takeFocus) field.current?.focus();
  }, [takeFocus]);

  return (
    <form
      noValidate
      className="flex flex-wrap items-end gap-x-2 gap-y-1 pt-2 pb-1"
      onSubmit={(event) => {
        event.preventDefault();
        const price = parsePrice(text);
        if (!price.valid) {
          setInvalid(true);
          return;
        }
        void change.run({ change: () => setPricePaidAction(itemId, price.cents), onSuccess: onClose });
      }}
    >
      <div className="min-w-32 flex-1 sm:max-w-60">
        <TextField
          ref={field}
          label="Price you paid"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          error={invalid ? PRICE_ERROR : undefined}
          onChange={(event) => {
            setText(event.target.value);
            setInvalid(false);
          }}
        />
      </div>
      <button type="submit" disabled={change.busy} className={buttonStyles.secondary}>
        Save price
      </button>
      <button type="button" disabled={change.busy} className={buttonStyles.quiet} onClick={onClose}>
        {cents === null ? 'Skip' : 'Cancel'}
      </button>
    </form>
  );
}
