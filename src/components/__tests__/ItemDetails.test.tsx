/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import type { OwnerItem } from '@/lib/listViews';
import { ItemDetails } from '../ItemDetails';

const mug: OwnerItem = { id: 'mug', name: 'Mug', description: '', link: null, priceCents: null, comment: null };

it('leaves no empty space when there is only a name', () => {
  const { container } = render(<ItemDetails item={mug} />);
  expect(container.querySelectorAll('p')).toHaveLength(0);
  expect(container).toHaveTextContent(/^Mug$/);
});

it('turns addresses in a comment into short links', () => {
  const comment = 'Or this one: https://www.shop.example/b?x=1, (http://b.example/c). Not javascript:alert(1)';
  render(<ItemDetails item={{ ...mug, link: 'https://a.example', comment }} />);
  const links = screen.getAllByRole('link', { name: 'link in the comment about Mug (opens in a new tab)' });
  expect(links.map((link) => link.getAttribute('href'))).toEqual(['https://www.shop.example/b?x=1', 'http://b.example/c']);
  for (const link of links) expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.getByText(/Or this one/)).toHaveTextContent('Not javascript:alert(1)');
  expect(screen.queryByText(/shop\.example/)).not.toBeInTheDocument();
});
