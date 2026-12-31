/** @jest-environment jsdom */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps } from 'react';
import { removeCashGiftAction, setCashGiftAction } from '../actions';
import { ShopperList } from '../ShopperList';

jest.mock('@/lib/passkeyClient', () => ({}));
jest.mock('../actions', () => ({ removeCashGiftAction: jest.fn(), setCashGiftAction: jest.fn() }));

const list: ComponentProps<typeof ShopperList> = {
  eventId: 'event',
  owner: { id: 'user-nora', name: 'Nora' },
  partner: null,
  items: [],
  cash: { yours: null, partners: null },
  spentCents: 0,
  archived: false,
};
const salon = { amountCents: 6000, note: 'Salon day' };
const add = { name: 'Add a cash gift' };

beforeEach(() => {
  for (const action of [removeCashGiftAction, setCashGiftAction]) {
    jest.mocked(action).mockReset().mockResolvedValue({ success: true });
  }
});

describe('cash gifts', () => {
  it('records one, even when the list is empty', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ShopperList {...list} />);
    expect(screen.getByText('Nothing on this list yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', add));
    expect(screen.getByLabelText('Amount')).toHaveFocus();
    expect(screen.getByText(/Nora won’t see this/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Amount'), '60');
    await user.type(screen.getByLabelText('What it’s for (optional)'), 'Salon day{Enter}and a car wash');
    await user.click(screen.getByRole('button', { name: 'Save cash gift' }));
    expect(setCashGiftAction).toHaveBeenCalledWith('event', 'user-nora', { amountCents: 6000, note: 'Salon day\nand a car wash' });
    await waitFor(() => expect(screen.queryByRole('textbox')).not.toBeInTheDocument());
    expect(screen.getByRole('group', { name: 'Your cash gift' })).toHaveFocus();

    rerender(<ShopperList {...list} cash={{ yours: salon, partners: null }} spentCents={6000} />);
    const gift = within(screen.getByRole('group', { name: 'Your cash gift' }));
    expect(gift.getByRole('heading', { name: 'Cash gift' })).toBeInTheDocument();
    expect(gift.getByText('$60')).toBeInTheDocument();
    expect(gift.getByText('Salon day')).toBeInTheDocument();
    expect(screen.queryByRole('button', add)).not.toBeInTheDocument();
  });

  it.each(['', '0', 'sixty'])('asks for a real amount instead of "%s"', async (amount) => {
    const user = userEvent.setup();
    render(<ShopperList {...list} />);
    await user.click(screen.getByRole('button', add));
    if (amount) await user.type(screen.getByLabelText('Amount'), amount);
    await user.click(screen.getByRole('button', { name: 'Save cash gift' }));
    expect(screen.getByLabelText('Amount')).toHaveAccessibleDescription('Enter an amount like 50 or 24.99.');
    expect(screen.getByLabelText('Amount')).toHaveFocus();
    expect(setCashGiftAction).not.toHaveBeenCalled();
  });

  it('changes the amount or note, or forgets the change when you cancel', async () => {
    const user = userEvent.setup();
    render(<ShopperList {...list} cash={{ yours: salon, partners: null }} />);
    await user.click(screen.getByRole('button', { name: 'Edit cash gift' }));
    await user.type(screen.getByLabelText('What it’s for (optional)'), ' and lunch');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(setCashGiftAction).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Edit cash gift' }));
    expect(screen.getByLabelText('Amount')).toHaveValue('60.00');
    await user.clear(screen.getByLabelText('What it’s for (optional)'));
    await user.click(screen.getByRole('button', { name: 'Save cash gift' }));
    expect(setCashGiftAction).toHaveBeenCalledWith('event', 'user-nora', { amountCents: 6000, note: null });
  });

  it('keeps what was typed when saving fails', async () => {
    jest.mocked(setCashGiftAction).mockResolvedValue({ success: false, error: 'Something went wrong.' });
    const user = userEvent.setup();
    render(<ShopperList {...list} />);
    await user.click(screen.getByRole('button', add));
    await user.type(screen.getByLabelText('Amount'), '60');
    await user.click(screen.getByRole('button', { name: 'Save cash gift' }));
    expect(await screen.findByText('Something went wrong.')).toHaveRole('alert');
    expect(screen.getByLabelText('Amount')).toHaveValue('60');
  });

  it('removes one', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<ShopperList {...list} cash={{ yours: salon, partners: null }} />);
    await user.click(screen.getByRole('button', { name: 'Remove cash gift' }));
    expect(removeCashGiftAction).toHaveBeenCalledWith('event', 'user-nora');
    rerender(<ShopperList {...list} />);
    expect(screen.getByRole('button', add)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Your cash gift' })).toHaveFocus();
  });

  it('shows a partner’s without letting you change it, and still lets you add yours', () => {
    render(<ShopperList {...list} partner="Theo" cash={{ yours: null, partners: salon }} />);
    expect(screen.getByRole('heading', { name: 'Cash gift' })).toBeInTheDocument();
    expect(screen.getByText('From Theo')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', add)]);
  });

  it('only shows what was given once the event is archived', () => {
    const { rerender } = render(<ShopperList {...list} archived cash={{ yours: salon, partners: null }} />);
    expect(screen.getByText('Salon day')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(<ShopperList {...list} archived />);
    expect(screen.queryByText('Cash gift')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
