import Link from 'next/link';
import { WrappingPaper } from '@/components/WrappingPaper';
import type { Wrap } from '@/lib/wraps';

interface EventHeaderProps {
  wrap: Wrap;
  title: string;
  subtitle: string;
  back: { label: string; href: string };
}

export function EventHeader({ wrap, title, subtitle, back }: EventHeaderProps) {
  return (
    <>
      <div className="relative h-40 overflow-hidden sm:h-52">
        <WrappingPaper wrap={wrap} />
      </div>
      <div className="mx-auto max-w-3xl px-5 pt-3 pb-6 sm:px-8">
        <Link
          href={back.href}
          className="text-accent inline-flex min-h-11 items-center font-semibold underline-offset-4 hover:underline"
        >
          {back.label}
        </Link>
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted mt-1 text-lg">{subtitle}</p>
      </div>
    </>
  );
}
