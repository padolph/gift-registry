import Link from 'next/link';
import { Icon } from './Icon';

interface BackLinkProps {
  href: string;
  children: React.ReactNode;
}

export function BackLink({ href, children }: BackLinkProps) {
  return (
    <Link href={href} className="text-accent -ml-1 inline-flex min-h-11 items-center gap-1 font-semibold">
      <Icon name="right" className="size-5 rotate-180" />
      {children}
    </Link>
  );
}
