'use client';

import { useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { Icon } from '@/components/Icon';
import { TextAreaField, TextField } from '@/components/TextField';
import { useProtectedChange, type ProtectedChange } from '@/components/useProtectedChange';
import type { CashGiftInput } from '@/lib/itemInput';
import type { CashGift } from '@/lib/listViews';
import { AMOUNT_ERROR } from '@/lib/messages';
import { formatCents, parsePrice } from '@/lib/money';
import { removeCashGiftAction, setCashGiftAction } from './actions';

interface CashGiftRowProps {
  eventId: string;
  owner: { id: string; name: string };
  partner: string | null;
  gift: CashGift | null;
  /** An archived event shows what was given, but it can't change. */
  archived: boolean;
}

/** Money you're giving the list's owner. They never see it, and it isn't on their list. */
export function CashGiftRow({ eventId, owner, partner, gift, archived }: CashGiftRowProps) {
  const change = useProtectedChange();
  const [editing, setEditing] = useState(false);
  const group = useRef<HTMLDivElement>(null);

  /** The button that was tapped goes away, so keep the keyboard and screen reader here. */
  const close = () => {
    setEditing(false);
    group.current?.focus();
  };

  return (
    <div ref={group} role="group" aria-label="Your cash gift" tabIndex={-1} className="outline-none">
      {gift && !editing && (
        <>
          <CashGiftDetails gift={gift} />
          <div className="-mb-1.5 flex min-h-11 flex-wrap items-center justify-between gap-x-2">
            <p className="text-muted min-w-0 text-sm wrap-anywhere">
              {partner ? `Only you and ${partner} can see this` : 'Only you can see this'}
            </p>
            {!archived && (
              <div className="-mr-3 ml-auto flex">
                <button
                  type="button"
                  aria-label="Edit cash gift"
                  disabled={change.busy}
                  className={buttonStyles.quiet}
                  onClick={() => setEditing(true)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label="Remove cash gift"
                  disabled={change.busy}
                  className={buttonStyles.quiet}
                  onClick={() => change.run({ change: () => removeCashGiftAction(eventId, owner.id), onSuccess: close })}
                >
                  Remove
                </button>
              </div>
            )}
          </div>
        </>
      )}
      {!gift && !editing && !archived && (
        <button type="button" className={`${buttonStyles.quiet} -ml-3`} onClick={() => setEditing(true)}>
          <Icon name="plus" /> Add a cash gift
        </button>
      )}
      {editing && (
        <CashGiftForm
          gift={gift}
          ownerName={owner.name}
          partner={partner}
          change={change}
          onSave={(input) => change.run({ change: () => setCashGiftAction(eventId, owner.id, input), onSuccess: close })}
          onClose={close}
        />
      )}
      {!editing && <ChangeStatus change={change} />}
    </div>
  );
}

interface CashGiftDetailsProps {
  gift: CashGift;
  /** Who gave it, if it wasn't you. */
  from?: string;
}

export function CashGiftDetails({ gift, from }: CashGiftDetailsProps) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-lg font-semibold">
        <h3 className="leading-snug">Cash gift</h3>
        <span className="tabular-nums">{formatCents(gift.amountCents)}</span>
      </div>
      {gift.note && <p className="text-muted wrap-anywhere whitespace-pre-line">{gift.note}</p>}
      {from && (
        <p className="text-muted flex items-center gap-1.5 font-semibold">
          <Icon name="check" />
          <span className="min-w-0 wrap-anywhere">From {from}</span>
        </p>
      )}
    </>
  );
}

interface CashGiftFormProps {
  gift: CashGift | null;
  ownerName: string;
  partner: string | null;
  change: ProtectedChange;
  onSave: (input: CashGiftInput) => Promise<void>;
  onClose: () => void;
}

function CashGiftForm({ gift, ownerName, partner, change, onSave, onClose }: CashGiftFormProps) {
  const [amount, setAmount] = useState(gift ? (gift.amountCents / 100).toFixed(2) : '');
  const [note, setNote] = useState(gift?.note ?? '');
  const [invalid, setInvalid] = useState(false);
  const amountField = useRef<HTMLInputElement>(null);

  return (
    <form
      noValidate
      className="bg-surface my-1 grid grid-cols-1 gap-3 rounded-2xl p-4"
      onSubmit={(event) => {
        event.preventDefault();
        const price = parsePrice(amount);
        if (!price.valid || !price.cents) {
          setInvalid(true);
          amountField.current?.focus();
          return;
        }
        void onSave({ amountCents: price.cents, note: note.trim() || null });
      }}
    >
      <h3 className="text-lg leading-snug font-semibold">Cash gift</h3>
      <p className="text-muted wrap-anywhere">
        For money, or for something you’ll pay for later. {ownerName} won’t see this. It counts toward what{' '}
        {partner ? `you and ${partner} have` : 'you’ve'} spent.
      </p>
      <div className="sm:max-w-60">
        <TextField
          ref={amountField}
          label="Amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          value={amount}
          error={invalid ? AMOUNT_ERROR : undefined}
          onChange={(event) => {
            setAmount(event.target.value);
            setInvalid(false);
          }}
        />
      </div>
      <TextAreaField
        label="What it’s for (optional)"
        rows={2}
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <ChangeStatus change={change} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={change.busy} className={buttonStyles.primary}>
          Save cash gift
        </button>
        <button type="button" disabled={change.busy} className={buttonStyles.secondary} onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
