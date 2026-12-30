import type { Wrap } from '@/lib/wraps';
import { AppNav, type NavItem } from './AppNav';

interface AppShellProps {
  nav: NavItem[];
  current: string;
  wrap?: Wrap;
  children: React.ReactNode;
}

export function AppShell({ nav, current, wrap = 'confetti', children }: AppShellProps) {
  return (
    <div data-wrap={wrap} className="pb-24 sm:pb-16">
      <a href="#main" className="bg-background sr-only z-20 rounded-full px-4 py-2 focus:not-sr-only focus:absolute">
        Skip to content
      </a>
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 sm:px-8">
        <span className="text-lg font-bold tracking-tight">Gift Registry</span>
        <AppNav items={nav} current={current} />
      </header>
      <main id="main" tabIndex={-1} className="outline-none">{children}</main>
    </div>
  );
}
