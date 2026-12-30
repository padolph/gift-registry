import Link from 'next/link';
import { Icon, type IconName } from './Icon';

export interface NavItem {
  label: string;
  href: string;
  icon: IconName;
}

interface AppNavProps {
  items: NavItem[];
  /** The href of the section being shown. */
  current: string;
}

/** A bar within thumb reach on phones, and across the top on wider screens. */
export function AppNav({ items, current }: AppNavProps) {
  return (
    <nav
      aria-label="Main"
      className="border-line bg-background fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:pb-0"
    >
      <ul className="flex sm:gap-1">
        {items.map(({ label, href, icon }) => (
          <li key={href} className="flex-1 sm:flex-none">
            <Link
              href={href}
              aria-current={href === current ? 'page' : undefined}
              className="text-muted hover:text-foreground aria-[current=page]:text-accent sm:aria-[current=page]:bg-surface flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold sm:min-h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-base"
            >
              <Icon name={icon} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
