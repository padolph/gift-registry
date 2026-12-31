'use client';

import { useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ChangeStatus } from '@/components/ChangeStatus';
import { TextAreaField, TextField } from '@/components/TextField';
import { useProtectedChange } from '@/components/useProtectedChange';
import { itemLimits, type ItemInput } from '@/lib/itemInput';
import { safeLink } from '@/lib/links';
import type { OwnerItem } from '@/lib/listViews';
import { PRICE_ERROR } from '@/lib/messages';
import { parsePrice } from '@/lib/money';
import type { ChangeResult } from '@/lib/registry';

interface ItemFormProps {
  item?: OwnerItem;
  onSave: (fields: ItemInput) => Promise<ChangeResult>;
  onRemove?: () => Promise<ChangeResult>;
  onRemoved?: () => void;
  onClose: () => void;
}

interface FieldErrors {
  name?: string;
  link?: string;
  price?: string;
}

function readText(data: FormData, field: string): string {
  const value = data.get(field);
  // Browsers send line breaks in a form as two characters.
  return typeof value === 'string' ? value.replace(/\r\n/g, '\n').trim() : '';
}

function validate(data: FormData): { fields: ItemInput } | { errors: FieldErrors } {
  const name = readText(data, 'name');
  const description = readText(data, 'description');
  const link = readText(data, 'link') || null;
  const price = parsePrice(readText(data, 'price'));

  const errors: FieldErrors = {};
  if (!name) errors.name = 'Enter a name for this gift.';
  if (link && !safeLink(link)) errors.link = 'Enter a full web address that starts with https://.';
  if (!price.valid) errors.price = PRICE_ERROR;

  if (Object.keys(errors).length > 0 || !price.valid) return { errors };
  return { fields: { name, description, link, priceCents: price.cents, comment: readText(data, 'comment') || null } };
}

export function ItemForm({ item, onSave, onRemove, onRemoved, onClose }: ItemFormProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const change = useProtectedChange();
  const formRef = useRef<HTMLFormElement>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validate(new FormData(event.currentTarget));
    if ('fields' in result) {
      const { fields } = result;
      setErrors({});
      void change.run({ change: () => onSave(fields), onSuccess: onClose });
      return;
    }
    setErrors(result.errors);
    const firstInvalid = Object.keys(result.errors)[0];
    formRef.current?.querySelector<HTMLInputElement>(`[name="${firstInvalid}"]`)?.focus();
  }

  return (
    <form ref={formRef} noValidate onSubmit={submit} className="bg-surface grid gap-4 rounded-2xl p-5">
      <TextField label="Name" name="name" maxLength={itemLimits.name} autoFocus defaultValue={item?.name} error={errors.name} />
      <TextField label="Description (optional)" name="description" maxLength={itemLimits.description} defaultValue={item?.description} />
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <TextField label="Link (optional)" name="link" type="url" inputMode="url" maxLength={itemLimits.link} defaultValue={item?.link ?? ''} error={errors.link} />
        <TextField
          label="Price (optional)"
          name="price"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={item?.priceCents == null ? '' : (item.priceCents / 100).toFixed(2)}
          error={errors.price}
        />
      </div>
      <TextAreaField label="Comment (optional)" name="comment" rows={2} maxLength={itemLimits.comment} defaultValue={item?.comment ?? ''} />
      <ChangeStatus change={change} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={change.busy} className={buttonStyles.primary}>
          {item ? 'Save changes' : 'Add to list'}
        </button>
        <button type="button" className={buttonStyles.secondary} onClick={onClose}>
          Cancel
        </button>
        {onRemove && (
          <button
            type="button"
            disabled={change.busy}
            className={`${buttonStyles.danger} sm:ml-auto`}
            onClick={() => change.run({ change: onRemove, onSuccess: onRemoved ?? onClose })}
          >
            Remove from list
          </button>
        )}
      </div>
    </form>
  );
}
