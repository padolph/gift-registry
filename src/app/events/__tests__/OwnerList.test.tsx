/** @jest-environment jsdom */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OwnerItem } from '@/lib/listViews';
import { addItemAction, changeItemAction, removeItemAction, reorderItemsAction } from '../actions';
import { OwnerList } from '../OwnerList';

jest.mock('@/lib/passkeyClient', () => ({}));
jest.mock('../actions', () => ({
  addItemAction: jest.fn(),
  changeItemAction: jest.fn(),
  removeItemAction: jest.fn(),
  reorderItemsAction: jest.fn(),
}));

const mug: OwnerItem = { id: 'a', name: 'Stoneware mug', description: 'Blue', link: null, priceCents: 3200, comment: null };
const book: OwnerItem = { id: 'b', name: 'Bird guide', description: 'Western edition', link: null, priceCents: null, comment: null };
const failure = { success: false as const, error: 'This event is archived, so nothing in it can change.' };

const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
const show = (items = [mug, book]) => render(<OwnerList eventId="event" items={items} />);

beforeEach(() => {
  for (const action of [addItemAction, changeItemAction, removeItemAction, reorderItemsAction]) {
    jest.mocked(action).mockReset().mockResolvedValue({ success: true });
  }
});

describe('OwnerList', () => {
  it('adds an item and closes the form', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Add a gift' }));
    await user.type(screen.getByLabelText('Name'), 'Wool socks');
    await user.type(screen.getByLabelText('Description (optional)'), 'Size medium');
    await user.type(screen.getByLabelText('Price (optional)'), '18.50');
    await user.click(screen.getByRole('button', { name: 'Add to list' }));
    expect(addItemAction).toHaveBeenCalledWith('event', {
      name: 'Wool socks', description: 'Size medium', link: null, priceCents: 1850, comment: null,
    });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add a gift' })).toHaveFocus());
  });

  it('needs only a name', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Add a gift' }));
    await user.type(screen.getByLabelText('Name'), 'Cranberry candle');
    await user.click(screen.getByRole('button', { name: 'Add to list' }));
    expect(addItemAction).toHaveBeenCalledWith('event', {
      name: 'Cranberry candle', description: '', link: null, priceCents: null, comment: null,
    });
  });

  it('keeps the lines of a long comment', async () => {
    const user = userEvent.setup();
    show([{ ...mug, comment: 'Not these:\nred, green' }]);
    await user.click(screen.getByRole('button', { name: 'Edit Stoneware mug' }));
    await user.type(screen.getByLabelText('Comment (optional)'), '{Enter}or blue');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(changeItemAction).toHaveBeenCalledWith('a', expect.objectContaining({ comment: 'Not these:\nred, green\nor blue' }));
  });

  it('points out each field that needs fixing', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Add a gift' }));
    await user.type(screen.getByLabelText('Link (optional)'), 'javascript:alert(1)');
    await user.type(screen.getByLabelText('Price (optional)'), 'lots');
    await user.click(screen.getByRole('button', { name: 'Add to list' }));
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name for this gift.');
    expect(screen.getByLabelText('Link (optional)')).toHaveAccessibleDescription(
      'Enter a full web address that starts with https://.',
    );
    expect(screen.getByLabelText('Price (optional)')).toHaveAccessibleDescription(
      'Enter a price like 24.99, or leave it blank.',
    );
    expect(screen.getByLabelText('Name')).toHaveFocus();
    expect(addItemAction).not.toHaveBeenCalled();
  });

  it('keeps what was typed when saving fails', async () => {
    jest.mocked(changeItemAction).mockResolvedValue(failure);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Edit Stoneware mug' }));
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'Tall mug');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(changeItemAction).toHaveBeenCalledWith('a', expect.objectContaining({ name: 'Tall mug', priceCents: 3200 }));
    expect(screen.getByText(failure.error)).toHaveRole('alert');
    expect(screen.getByLabelText('Name')).toHaveValue('Tall mug');
  });

  it('removes an item', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Edit Bird guide' }));
    await user.click(screen.getByRole('button', { name: 'Remove from list' }));
    expect(removeItemAction).toHaveBeenCalledWith('b');
  });

  describe('on a slow device, where the screen updates late', () => {
    beforeEach(() => {
      jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        callback(0);
        return 0;
      });
    });
    afterEach(() => jest.restoreAllMocks());

    it('goes back to the item that was changed', async () => {
      const user = userEvent.setup();
      show();
      await user.click(screen.getByRole('button', { name: 'Edit Bird guide' }));
      await user.click(screen.getByRole('button', { name: 'Save changes' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Bird guide' })).toHaveFocus());
    });

    it('goes to the add button after removing an item, which may still be showing', async () => {
      const user = userEvent.setup();
      show();
      await user.click(screen.getByRole('button', { name: 'Edit Bird guide' }));
      await user.click(screen.getByRole('button', { name: 'Remove from list' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Add a gift' })).toHaveFocus());
    });
  });

  it('moves an item right away, and announces it', async () => {
    let finish = () => {};
    jest.mocked(reorderItemsAction).mockReturnValue(
      new Promise((resolve) => (finish = () => resolve({ success: true }))),
    );
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Move Bird guide up' }));
    expect(names()).toEqual(['Bird guide', 'Stoneware mug']);
    expect(reorderItemsAction).toHaveBeenCalledWith('event', ['b', 'a']);
    expect(screen.getByRole('button', { name: 'Move Bird guide up' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Bird guide is now 1 of 2.');
    await act(async () => finish());
  });

  it('puts the item back if the move fails', async () => {
    jest.mocked(reorderItemsAction).mockResolvedValue(failure);
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: 'Move Bird guide up' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(failure.error);
    expect(names()).toEqual(['Stoneware mug', 'Bird guide']);
  });

  it('links to importing and exporting', () => {
    show([]);
    expect(screen.getByRole('link', { name: 'Import or export' })).toHaveAttribute('href', '/events/event/import');
  });

  it('invites the owner to start when the list is empty', () => {
    show([]);
    expect(screen.getByText('Your list is empty. Add the first thing you’d love to get.')).toBeInTheDocument();
  });
});
