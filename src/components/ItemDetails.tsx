import type { OwnerItem } from '@/lib/listViews';
import { safeLink } from '@/lib/links';
import { formatCents } from '@/lib/money';
import { Icon } from './Icon';

interface ItemDetailsProps {
  item: OwnerItem;
}

/** The part of an item that everyone sees. */
export function ItemDetails({ item }: ItemDetailsProps) {
  const link = safeLink(item.link);
  return (
    <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-lg leading-snug font-semibold wrap-anywhere">{item.name}</h3>
        {item.priceCents !== null && (
          <span className="text-lg font-semibold tabular-nums">{formatCents(item.priceCents)}</span>
        )}
      </div>
      <p className="text-muted wrap-anywhere">{item.description}</p>
      {item.comment && <p className="mt-1 wrap-anywhere">“{item.comment}”</p>}
      {link && (
        <a
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent inline-flex min-h-11 items-center gap-1.5 font-semibold underline-offset-4 hover:underline"
        >
          <span>
            {link.host}
            <span className="sr-only"> (opens in a new tab)</span>
          </span>
          <Icon name="external" className="size-4" />
        </a>
      )}
    </div>
  );
}
