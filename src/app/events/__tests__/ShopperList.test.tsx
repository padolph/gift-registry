/** @jest-environment jsdom */
import type { ComponentProps } from 'react';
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

const bought = { status: 'bought-by-you' as const, pricePaidCents: null, notice: null };
const unpriced: ShopperItem = { ...mug, purchase: bought };
const PRICE_LABEL = 'Price you paid';

function row(name: string) {
  const item = screen.getByRole('heading', { name }).closest('li');
  if (!item) throw new Error(`No row for ${name}`);
  return within(item);
}
const list: ComponentProps<typeof ShopperList> = {
  eventId: 'event',
  owner: { id: 'user-nora', name: 'Nora' },
  partner: null,
  items: [mug, book, socks],
  cash: { yours: null, partners: null },
  spentCents: 1850,
  archived: false,
};
const show = (items = list.items, archived = false, partner: string | null = null) =>
  render(<ShopperList {...list} items={items} archived={archived} partner={partner} />);

beforeEach(() => {
  for (const action of [buyItemAction, setPricePaidAction, undoPurchaseAction]) {
    jest.mocked(action).mockReset().mockResolvedValue({ success: true });
  }
});

describe('ShopperList', () => {
  it('shows what is available, what is taken, what you bought and your total', () => {
    show();
    expect(row('Stoneware mug').getByRole('button', { name: 'Mark as bought: Stoneware mug' })).toBeEnabled();
    expect(row('Bird guide').getByText('Already bought')).toBeInTheDocument();
    expect(row('Bird guide').queryByRole('button')).not.toBeInTheDocument();
    expect(row('Wool socks').getByText('You paid $18.50')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Your spending on Nora' })).toHaveTextContent('$18.50');
  });

  it('marks a gift as bought and keeps the keyboard in place', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Mark as bought: Stoneware mug' }));
    expect(buyItemAction).toHaveBeenCalledWith('mug');
    await waitFor(() => expect(row('Stoneware mug').getByRole('group', { name: 'Buying Stoneware mug' })).toHaveFocus());
  });

  it('says so when someone else got there first', async () => {
    jest.mocked(buyItemAction).mockResolvedValue({ success: false, error: 'Someone else already bought this one.' });
    const user = userEvent.setup();
    const { rerender } = show();
    await user.click(screen.getByRole('button', { name: 'Mark as bought: Stoneware mug' }));
    // The page also refreshes, which must not hide the explanation.
    rerender(
      <ShopperList {...list} items={[{ ...mug, purchase: { status: 'bought-by-someone-else' } }]} spentCents={0} />,
    );
    expect(row('Stoneware mug').getByText('Someone else already bought this one.')).toHaveRole('alert');
    expect(row('Stoneware mug').getByText('Already bought')).toBeInTheDocument();
  });

  it('asks for the price right after you buy something, and lets you skip it', async () => {
    const user = userEvent.setup();
    const { rerender } = show([mug]);
    await user.click(screen.getByRole('button', { name: 'Mark as bought: Stoneware mug' }));
    rerender(<ShopperList {...list} items={[unpriced]} spentCents={0} />);
    expect(row('Stoneware mug').getByText('You bought this')).toBeInTheDocument();
    expect(screen.getByLabelText(PRICE_LABEL)).toHaveValue('');
    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add price for Stoneware mug' })).toBeInTheDocument();
  });

  it('keeps the form closed on gifts you bought earlier, with or without a price', () => {
    show([unpriced, socks]);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save price' })).not.toBeInTheDocument();
    expect(row('Stoneware mug').getByRole('button', { name: 'Add price for Stoneware mug' })).toBeInTheDocument();
    expect(row('Wool socks').getByRole('button', { name: 'Edit price for Wool socks' })).toBeInTheDocument();
  });

  it('changes a saved price, then closes the form and shows the new one', async () => {
    const user = userEvent.setup();
    const { rerender } = show([socks]);
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    const field = screen.getByLabelText(PRICE_LABEL);
    expect(field).toHaveFocus();
    expect(field).toHaveValue('18.50');
    await user.clear(field);
    await user.type(field, '20');
    await user.click(screen.getByRole('button', { name: 'Save price' }));
    expect(setPricePaidAction).toHaveBeenCalledWith('socks', 2000);
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Buying Wool socks' })).toHaveFocus();
    rerender(
      <ShopperList {...list} items={[{ ...socks, purchase: { ...bought, pricePaidCents: 2000 } }]} spentCents={2000} />,
    );
    expect(screen.getByText('You paid $20')).toBeInTheDocument();
  });

  it('clears a price that is left blank', async () => {
    const user = userEvent.setup();
    show([socks]);
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    await user.clear(screen.getByLabelText(PRICE_LABEL));
    await user.click(screen.getByRole('button', { name: 'Save price' }));
    expect(setPricePaidAction).toHaveBeenCalledWith('socks', null);
  });

  it('forgets what was typed when you cancel', async () => {
    const user = userEvent.setup();
    show([socks]);
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    await user.type(screen.getByLabelText(PRICE_LABEL), '99');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setPricePaidAction).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Buying Wool socks' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    expect(screen.getByLabelText(PRICE_LABEL)).toHaveValue('18.50');
  });

  it('explains a price it cannot read and keeps what was typed', async () => {
    const user = userEvent.setup();
    show([socks]);
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    const field = screen.getByLabelText(PRICE_LABEL);
    await user.clear(field);
    await user.type(field, 'thirty');
    await user.click(screen.getByRole('button', { name: 'Save price' }));
    expect(field).toHaveValue('thirty');
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription('Enter a price like 24.99, or leave it blank.');
    expect(setPricePaidAction).not.toHaveBeenCalled();
  });

  it('keeps the form and what was typed when saving fails', async () => {
    jest.mocked(setPricePaidAction).mockResolvedValue({ success: false, error: 'Something went wrong.' });
    const user = userEvent.setup();
    show([socks]);
    await user.click(screen.getByRole('button', { name: 'Edit price for Wool socks' }));
    const field = screen.getByLabelText(PRICE_LABEL);
    await user.clear(field);
    await user.type(field, '20');
    await user.click(screen.getByRole('button', { name: 'Save price' }));
    expect(await screen.findByText('Something went wrong.')).toHaveRole('alert');
    expect(field).toHaveValue('20');
  });

  it('lets you undo a purchase', async () => {
    const user = userEvent.setup();
    show();
    await user.click(row('Wool socks').getByRole('button', { name: 'Undo buying Wool socks' }));
    expect(undoPurchaseAction).toHaveBeenCalledWith('socks');
  });

  it('tells you when a gift you bought was changed or removed', () => {
    show([
      { ...mug, purchase: { ...bought, notice: 'changed' } },
      { ...book, purchase: { ...bought, notice: 'removed' } },
    ]);
    expect(row('Stoneware mug').getByText('Nora changed this after you bought it.')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Nora took this off the list after you bought it.')).toBeInTheDocument();
  });

  it('shows combined spending, and what a partner bought without letting you change it', () => {
    const theirs = { status: 'bought-by-partner' as const, notice: null };
    show(
      [
        { ...mug, purchase: { ...theirs, pricePaidCents: 1850 } },
        { ...book, purchase: { ...theirs, pricePaidCents: null, notice: 'removed' } },
      ],
      false,
      'Theo',
    );
    const total = screen.getByRole('status', { name: 'Spending on Nora by you and Theo' });
    expect(total).toHaveTextContent('You and Theo have spent on Nora$18.50');
    expect(row('Stoneware mug').getByText('Theo bought this for $18.50')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Theo bought this, with no price yet')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Nora took this off the list after Theo bought it.')).toBeInTheDocument();
    expect(row('Stoneware mug').queryByRole('button')).not.toBeInTheDocument();
    expect(row('Bird guide').queryByRole('button')).not.toBeInTheDocument();
  });

  it('only shows what happened once the event is archived', () => {
    show(undefined, true);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(row('Wool socks').getByText('You paid $18.50')).toBeInTheDocument();
    expect(row('Bird guide').getByText('Already bought')).toBeInTheDocument();
  });

  it('shows any store link as just "link", and ignores unsafe ones', () => {
    const address = `https://www.store.example/mug?${'tracking=1234567890&'.repeat(40)}`;
    show([{ ...mug, link: address }, { ...book, link: 'javascript:alert(1)' }]);
    const link = screen.getByRole('link', { name: 'link to Stoneware mug (opens in a new tab)' });
    expect(link).toHaveAttribute('href', address);
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByText(/store\.example/)).not.toBeInTheDocument();
    expect(row('Bird guide').queryByRole('link')).not.toBeInTheDocument();
  });
});
