import type { ReactNode } from 'react';
import type { OwnerItem } from '@/lib/listViews';
import { safeLink } from '@/lib/links';
import { formatCents } from '@/lib/money';
import { Icon } from './Icon';

interface ItemDetailsProps {
  item: OwnerItem;
  /** Sits beside the description, or below it when there's no room. */
  children?: ReactNode;
}

/** The part of an item that everyone sees. */
export function ItemDetails({ item, children }: ItemDetailsProps) {
  const link = safeLink(item.link);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg leading-snug font-semibold wrap-anywhere">{item.name}</h3>
        {item.priceCents !== null && (
          <span className="text-lg font-semibold tabular-nums">{formatCents(item.priceCents)}</span>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <div className="min-w-40 flex-1">
          <p className="text-muted wrap-anywhere">
            {item.description}
            {link && (
              <>
                {' '}
                {/* The padding makes it easier to tap without making the line taller. */}
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent -my-2.5 inline-block max-w-full py-2.5 font-semibold underline-offset-4 hover:underline"
                >
                  link
                  <span className="sr-only">{` to ${item.name} (opens in a new tab)`}</span>
                  <Icon name="external" className="ml-1 inline size-4 align-[-0.125em]" />
                </a>
              </>
            )}
          </p>
          {item.comment && <p className="wrap-anywhere">“{item.comment}”</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
