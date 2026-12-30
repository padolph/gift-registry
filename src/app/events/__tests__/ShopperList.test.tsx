/** @jest-environment jsdom */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ShopperItem } from '@/lib/listViews';
import { buyItemAction, setPricePaidAction, undoPurchaseAction } from '../actions';
import { ShopperList } from '../ShopperList';

jest.mock('@/lib/passkeyClient', () => ({}));
jest.mock('../actions', () => ({ buyItemAction: jest.fn(), setPricePaidAction: jest.fn(), undoPurchaseAction: jest.fn() }));

const base = { description: 'A description', link: null, priceCents: null, comment: null };
const mug: ShopperItem = { ...base, id: 'mug', name: 'Stoneware mug', priceCents: 3200, purchase: { status: 'available' } };
const book: ShopperItem = { ...base, id: 'book', name: 'Bird guide', purchase: { status: 'bought-by-someone-else' } };
const socks: ShopperItem = {
  ...base, id: 'socks', name: 'Wool socks', purchase: { status: 'bought-by-you', pricePaidCents: 1850, notice: null },
};

function row(name: string) {
  const item = screen.getByRole('heading', { name }).closest('li');
  if (!item) throw new Error(`No row for ${name}`);
  return within(item);
}
const show = (items = [mug, book, socks], archived = false, partner: string | null = null) =>
  render(<ShopperList ownerName="Nora" partner={partner} items={items} spentCents={1850} archived={archived} />);

beforeEach(() => {
  for (const action of [buyItemAction, setPricePaidAction, undoPurchaseAction]) {
    jest.mocked(action).mockReset().mockResolvedValue({ success: true });
  }
});

describe('ShopperList', () => {
  it('shows what is available, what is taken, what you bought and your total', () => {
    show();
    expect(row('Stoneware mug').getByRole('button', { name: 'I bought this: Stoneware mug' })).toBeEnabled();
    expect(row('Bird guide').getByText('Already bought')).toBeInTheDocument();
    expect(row('Bird guide').queryByRole('button')).not.toBeInTheDocument();
    expect(row('Wool socks').getByText('You bought this')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Your spending on Nora' })).toHaveTextContent('$18.50');
  });

  it('marks a gift as bought and keeps the keyboard in place', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'I bought this: Stoneware mug' }));
    expect(buyItemAction).toHaveBeenCalledWith('mug');
    await waitFor(() => expect(row('Stoneware mug').getByRole('group', { name: 'Buying Stoneware mug' })).toHaveFocus());
  });

  it('says so when someone else got there first', async () => {
    jest.mocked(buyItemAction).mockResolvedValue({ success: false, error: 'Someone else already bought this one.' });
    const user = userEvent.setup();
    const { rerender } = show();
    await user.click(screen.getByRole('button', { name: 'I bought this: Stoneware mug' }));
    // The page also refreshes, which must not hide the explanation.
    rerender(
      <ShopperList ownerName="Nora" partner={null} items={[{ ...mug, purchase: { status: 'bought-by-someone-else' } }]} spentCents={0} archived={false} />,
    );
    expect(row('Stoneware mug').getByText('Someone else already bought this one.')).toHaveRole('alert');
    expect(row('Stoneware mug').getByText('Already bought')).toBeInTheDocument();
  });

  it('saves the price you paid, or clears it', async () => {
    const user = userEvent.setup();
    show();
    const field = row('Wool socks').getByLabelText('Price you paid (optional)');
    expect(field).toHaveValue('18.50');
    await user.clear(field);
    await user.type(field, '20');
    await user.click(row('Wool socks').getByRole('button', { name: 'Save price' }));
    expect(setPricePaidAction).toHaveBeenCalledWith('socks', 2000);
    expect(await row('Wool socks').findByRole('button', { name: 'Saved' })).toBeInTheDocument();
    await user.clear(field);
    await user.click(row('Wool socks').getByRole('button', { name: 'Save price' }));
    expect(setPricePaidAction).toHaveBeenLastCalledWith('socks', null);
  });

  it('explains a price it cannot read and keeps what was typed', async () => {
    const user = userEvent.setup();
    show();
    const field = row('Wool socks').getByLabelText('Price you paid (optional)');
    await user.clear(field);
    await user.type(field, 'thirty');
    await user.click(row('Wool socks').getByRole('button', { name: 'Save price' }));
    expect(field).toHaveValue('thirty');
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('Enter a price like 24.99, or leave it blank.');
    expect(setPricePaidAction).not.toHaveBeenCalled();
  });

  it('lets you undo a purchase', async () => {
    const user = userEvent.setup();
    show();
    await user.click(row('Wool socks').getByRole('button', { name: 'Undo buying Wool socks' }));
    expect(undoPurchaseAction).toHaveBeenCalledWith('socks');
  });

  it('tells you when a gift you bought was changed or removed', () => {
    const bought = { status: 'bought-by-you' as const, pricePaidCents: null };
    show([
      { ...mug, purchase: { ...bought, notice: 'changed' } },
      { ...book, purchase: { ...bought, notice: 'removed' } },
    ]);
    expect(row('Stoneware mug').getByText('Nora changed this after you bought it.')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Nora took this off the list after you bought it.')).toBeInTheDocument();
  });

  it('shows combined spending, and what a partner bought without letting you change it', () => {
    const bought = { status: 'bought-by-partner' as const, notice: null };
    show(
      [
        { ...mug, purchase: { ...bought, pricePaidCents: 1850 } },
        { ...book, purchase: { ...bought, pricePaidCents: null, notice: 'removed' } },
      ],
      false,
      'Theo',
    );
    const total = screen.getByRole('status', { name: 'Spending on Nora by you and Theo' });
    expect(total).toHaveTextContent('You and Theo have spent on Nora$18.50');
    expect(row('Stoneware mug').getByText('Theo bought this for $18.50')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Theo bought this, with no price yet')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Nora took this off the list after Theo bought it.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('only shows what happened once the event is archived', () => {
    show(undefined, true);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(row('Wool socks').getByText('You bought this for $18.50')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Already bought')).toBeInTheDocument();
  });

  it('opens store links safely and ignores unsafe ones', () => {
    show([{ ...mug, link: 'https://www.store.example/mug' }, { ...book, link: 'javascript:alert(1)' }]);
    expect(screen.getByRole('link', { name: /store\.example/ })).toHaveAttribute('rel', 'noopener noreferrer');
    expect(row('Bird guide').queryByRole('link')).not.toBeInTheDocument();
  });
});
