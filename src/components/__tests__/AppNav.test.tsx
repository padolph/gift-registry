/** @jest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import { AppNav } from '../AppNav';

const items = [
  { label: 'Events', href: '/events', icon: 'gift' as const },
  { label: 'Shopping', href: '/shopping', icon: 'bag' as const },
];

describe('AppNav', () => {
  it('links to every section and marks the current one', () => {
    render(<AppNav items={items} current="/shopping" />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Events' })).not.toHaveAttribute('aria-current');
    expect(within(nav).getByRole('link', { name: 'Shopping' })).toHaveAttribute('aria-current', 'page');
  });
});
