'use client';

import Link from 'next/link';
import { startTransition, useEffect, useOptimistic, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { ItemDetails } from '@/components/ItemDetails';
import { UNEXPECTED } from '@/components/useProtectedChange';
import type { OwnerItem } from '@/lib/listViews';
import { addItemAction, changeItemAction, removeItemAction, reorderItemsAction } from './actions';
import { ItemForm } from './ItemForm';

interface OwnerListProps {
  eventId: string;
  items: OwnerItem[];
}

const NEW_ITEM = 'new';

/** Your own list. It has no purchase information to show, by design. */
export function OwnerList({ eventId, items: savedItems }: OwnerListProps) {
  const [items, showOrder] = useOptimistic(savedItems);
  const [editing, setEditing] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [moveError, setMoveError] = useState<string | null>(null);
  const container = useRef<HTMLDivElement>(null);
  /** Which button gets the keyboard focus when the form closes. */
  const returnTo = useRef<string | null>(null);

  function move(from: number, to: number) {
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    setMoveError(null);
    setAnnouncement(`${item.name} is now ${to + 1} of ${next.length}.`);
    startTransition(async () => {
      showOrder(next);
      const ids = next.map(({ id }) => id);
      const result = await reorderItemsAction(eventId, ids).catch(() => UNEXPECTED);
      if (result.success) return;
      startTransition(() => {
        setMoveError(result.error);
        setAnnouncement('');
      });
    });
  }

  /** Closes the form and puts the keyboard back where it was. */
  function closeForm() {
    returnTo.current = editing === NEW_ITEM ? 'add' : `edit-${editing}`;
    setEditing(null);
  }

  /** A removed item can still be showing for a moment, so don't go back to it. */
  function closeRemoved() {
    returnTo.current = 'add';
    setEditing(null);
  }

  // The button only exists again once the form has closed, however long that takes.
  useEffect(() => {
    if (editing !== null || returnTo.current === null) return;
    const buttons = [...(container.current?.querySelectorAll<HTMLButtonElement>('button[data-opens]') ?? [])];
    (buttons.find(({ dataset }) => dataset.opens === returnTo.current) ?? buttons[0])?.focus();
    returnTo.current = null;
  }, [editing]);

  return (
    <div ref={container}>
      {editing === NEW_ITEM ? (
        <ItemForm onSave={(fields) => addItemAction(eventId, fields)} onClose={closeForm} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-opens="add"
            className={`${buttonStyles.primary} grow sm:grow-0`}
            onClick={() => setEditing(NEW_ITEM)}
          >
            <Icon name="plus" /> Add a gift
          </button>
          <Link href={`/events/${eventId}/import`} className={`${buttonStyles.secondary} grow sm:grow-0`}>
            Import or export
          </Link>
        </div>
      )}
      <p role="status" className="sr-only">
        {announcement}
      </p>
      <div className="pt-2">
        <ErrorNote>{moveError}</ErrorNote>
      </div>
      {items.length === 0 && (
        <p className="text-muted py-8 text-lg">Your list is empty. Add the first thing you’d love to get.</p>
      )}
      <ul className="divide-line divide-y">
        {items.map((item, index) => (
          <li key={item.id} className="py-3">
            {editing === item.id ? (
              <ItemForm
                item={item}
                onSave={(fields) => changeItemAction(item.id, fields)}
                onRemove={() => removeItemAction(item.id)}
                onRemoved={closeRemoved}
                onClose={closeForm}
              />
            ) : (
              <div className="grid sm:flex sm:items-start sm:gap-6">
                <ItemDetails item={item} />
                <div className="-ml-3 flex items-center sm:ml-0">
                  <button
                    type="button"
                    data-opens={`edit-${item.id}`}
                    aria-label={`Edit ${item.name}`}
                    className={buttonStyles.quiet}
                    onClick={() => setEditing(item.id)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.name} up`}
                    className={buttonStyles.icon}
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <Icon name="up" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${item.name} down`}
                    className={buttonStyles.icon}
                    disabled={index === items.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <Icon name="down" />
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
