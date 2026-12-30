import type { Wrap } from '@/lib/wraps';
import { formatEventDate } from '@/lib/dates';
import { GiftTag } from './GiftTag';
import { WrappingPaper } from './WrappingPaper';

interface EventCardProps {
  name: string;
  /** A calendar date, YYYY-MM-DD. */
  date: string;
  wrap: Wrap;
  detail: string;
}

/** An event as a wrapped present. Put it inside a link to make it open something. */
export function EventCard({ name, date, wrap, detail }: EventCardProps) {
  return (
    <div
      data-wrap={wrap}
      className="group relative flex min-h-64 items-end overflow-hidden rounded-3xl p-4 sm:min-h-72"
    >
      <WrappingPaper wrap={wrap} />
      <GiftTag className="w-full transition-transform in-[a]:group-hover:-translate-y-1">
        <h2 className="text-2xl font-bold tracking-tight wrap-anywhere">{name}</h2>
        <p>{formatEventDate(date)}</p>
        <p className="text-muted">{detail}</p>
      </GiftTag>
    </div>
  );
}
