/** @jest-environment jsdom */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ShopperItem } from '@/lib/listViews';
import { ShopperList } from '../ShopperList';

const base = { description: 'A description', link: null, priceCents: null, comment: null };
const items: ShopperItem[] = [
  { ...base, id: 'mug', name: 'Stoneware mug', priceCents: 3200, purchase: { status: 'available' } },
  { ...base, id: 'book', name: 'Bird guide', purchase: { status: 'bought-by-someone-else' } },
  {
    ...base,
    id: 'socks',
    name: 'Wool socks',
    purchase: { status: 'bought-by-you', pricePaidCents: 1850, notice: null },
  },
];

function row(name: string): HTMLElement {
  const item = screen.getByRole('heading', { name }).closest('li');
  if (!item) throw new Error(`No row for ${name}`);
  return item;
}

describe('ShopperList', () => {
  it('shows what is available, what is taken, and what you bought', () => {
    render(<ShopperList ownerName="Nora" initialItems={items} />);
    expect(within(row('Stoneware mug')).getByRole('button', { name: 'I bought this: Stoneware mug' })).toBeEnabled();
    expect(within(row('Bird guide')).getByText('Already bought')).toBeInTheDocument();
    expect(within(row('Bird guide')).queryByRole('button')).not.toBeInTheDocument();
    expect(within(row('Wool socks')).getByText('You bought this')).toBeInTheDocument();
  });

  it('adds up only what you paid', async () => {
    const user = userEvent.setup();
    render(<ShopperList ownerName="Nora" initialItems={items} />);
    const total = screen.getByRole('status', { name: 'Your spending on Nora' });
    expect(total).toHaveTextContent('$18.50');

    await user.click(screen.getByRole('button', { name: 'I bought this: Stoneware mug' }));
    await user.type(within(row('Stoneware mug')).getByLabelText('Price you paid (optional)'), '30');
    await user.click(within(row('Stoneware mug')).getByRole('button', { name: 'Save price' }));
    expect(total).toHaveTextContent('$48.50');
  });

  it('explains a price it cannot read and keeps what was typed', async () => {
    const user = userEvent.setup();
    render(<ShopperList ownerName="Nora" initialItems={items} />);
    await user.click(screen.getByRole('button', { name: 'I bought this: Stoneware mug' }));
    const field = within(row('Stoneware mug')).getByLabelText('Price you paid (optional)');
    await user.type(field, 'thirty');
    await user.click(within(row('Stoneware mug')).getByRole('button', { name: 'Save price' }));
    expect(field).toHaveValue('thirty');
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('Enter a price like 24.99, or leave it blank.');
  });

  it('lets you undo a purchase', async () => {
    const user = userEvent.setup();
    render(<ShopperList ownerName="Nora" initialItems={items} />);
    await user.click(within(row('Wool socks')).getByRole('button', { name: 'Undo buying Wool socks' }));
    expect(screen.getByRole('button', { name: 'I bought this: Wool socks' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Your spending on Nora' })).toHaveTextContent('$0');
  });

  it('tells you when a gift you bought was changed or removed', () => {
    const [mug, book] = items;
    if (!mug || !book) throw new Error('Missing sample items');
    const bought = { status: 'bought-by-you' as const, pricePaidCents: null };
    render(
      <ShopperList
        ownerName="Nora"
        initialItems={[
          { ...mug, purchase: { ...bought, notice: 'changed' } },
          { ...book, purchase: { ...bought, notice: 'removed' } },
        ]}
      />,
    );
    expect(within(row('Stoneware mug')).getByText('Nora changed this after you bought it.')).toBeInTheDocument();
    expect(within(row('Bird guide')).getByText('Nora took this off the list after you bought it.')).toBeInTheDocument();
  });

  it('opens store links safely and ignores unsafe ones', () => {
    const [mug, book] = items;
    if (!mug || !book) throw new Error('Missing sample items');
    render(
      <ShopperList
        ownerName="Nora"
        initialItems={[
          { ...mug, link: 'https://www.store.example/mug' },
          { ...book, link: 'javascript:alert(1)' },
        ]}
      />,
    );
    const link = screen.getByRole('link', { name: /store\.example/ });
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(within(row('Bird guide')).queryByRole('link')).not.toBeInTheDocument();
  });
});
