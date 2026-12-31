import { WrappingPaper } from './WrappingPaper';
import type { Wrap } from '@/lib/wraps';
import { BackLink } from './BackLink';

interface EventHeaderProps {
  wrap: Wrap;
  title: string;
  subtitle: string;
  back: { label: string; href: string };
}

export function EventHeader({ wrap, title, subtitle, back }: EventHeaderProps) {
  return (
    <>
      <div className="relative h-24 overflow-hidden sm:h-52">
        <WrappingPaper wrap={wrap} />
      </div>
      <div className="mx-auto max-w-3xl px-5 pt-2 pb-4 sm:pb-6 sm:px-8">
        <BackLink href={back.href}>{back.label}</BackLink>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight wrap-anywhere">{title}</h1>
        <p className="text-muted mt-1 sm:text-lg">{subtitle}</p>
      </div>
    </>
  );
}
