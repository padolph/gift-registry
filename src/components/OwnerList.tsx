'use client';

import { useState } from 'react';
import type { OwnerItem } from '@/lib/listViews';
import { buttonStyles } from './buttonStyles';
import { Icon } from './Icon';
import { ItemDetails } from './ItemDetails';
import { ItemForm, type ItemFields } from './ItemForm';

interface OwnerListProps {
  initialItems: OwnerItem[];
}

const NEW_ITEM = 'new';

/** Your own list. It has no purchase information to show, by design. */
export function OwnerList({ initialItems }: OwnerListProps) {
  const [items, setItems] = useState(initialItems);
  const [editing, setEditing] = useState<string | null>(null);

  function move(from: number, to: number) {
    setItems((current) => {
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function add(fields: ItemFields) {
    setItems((current) => [...current, { id: `new-${Date.now()}`, ...fields }]);
    setEditing(null);
  }

  function update(id: string, fields: ItemFields) {
    setItems((current) => current.map((item) => (item.id === id ? { id, ...fields } : item)));
    setEditing(null);
  }

  function remove(id: string) {
    setItems((current) => current.filter((item) => item.id !== id));
    setEditing(null);
  }

  return (
    <>
      {editing === NEW_ITEM ? (
        <ItemForm onSave={add} onCancel={() => setEditing(null)} />
      ) : (
        <button type="button" className={`${buttonStyles.primary} w-full sm:w-fit`} onClick={() => setEditing(NEW_ITEM)}>
          <Icon name="plus" /> Add a gift
        </button>
      )}
      {items.length === 0 && (
        <p className="text-muted py-8 text-lg">Your list is empty. Add the first thing you’d love to get.</p>
      )}
      <ul className="divide-line mt-2 divide-y">
        {items.map((item, index) => (
          <li key={item.id} className="py-5">
            {editing === item.id ? (
              <ItemForm
                item={item}
                onSave={(fields) => update(item.id, fields)}
                onCancel={() => setEditing(null)}
                onRemove={() => remove(item.id)}
              />
            ) : (
              <div className="grid gap-1 sm:flex sm:items-start sm:gap-6">
                <ItemDetails item={item} />
                <div className="-ml-3 flex items-center sm:ml-0">
                  <button type="button" aria-label={`Edit ${item.name}`} className={buttonStyles.quiet} onClick={() => setEditing(item.id)}>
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
    </>
  );
}
