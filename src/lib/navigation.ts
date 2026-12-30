import type { NavItem } from '@/components/AppNav';

/** The sections this person can open. */
export function navFor({ isAdmin }: { isAdmin: boolean }): NavItem[] {
  return [
    { label: 'Events', href: '/', icon: 'gift' },
    { label: 'Shopping', href: '/shopping', icon: 'bag' },
    ...(isAdmin ? [{ label: 'Admin', href: '/admin', icon: 'people' } as const] : []),
    { label: 'Account', href: '/account', icon: 'person' },
  ];
}
