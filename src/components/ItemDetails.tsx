import type { ReactNode } from 'react';
import type { OwnerItem } from '@/lib/listViews';
import { safeLink } from '@/lib/links';
import { formatCents } from '@/lib/money';
import { ShortLink, TextWithLinks } from './ShortLink';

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
          {(item.description || link) && (
            <p className="text-muted wrap-anywhere">
              {item.description}
              {link && (
                <>
                  {' '}
                  <ShortLink href={link} about={`to ${item.name}`} />
                </>
              )}
            </p>
          )}
          {item.comment && (
            <p className="wrap-anywhere whitespace-pre-line">
              “<TextWithLinks text={item.comment} about={`in the comment about ${item.name}`} />”
            </p>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
