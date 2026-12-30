/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OwnerItem } from '@/lib/listViews';
import { OwnerList } from '../OwnerList';

const items: OwnerItem[] = [
  { id: 'a', name: 'Stoneware mug', description: 'Blue', link: null, priceCents: 3200, comment: null },
  { id: 'b', name: 'Bird guide', description: 'Western edition', link: null, priceCents: null, comment: null },
];

const names = () => screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);

describe('OwnerList', () => {
  it('adds an item', async () => {
    const user = userEvent.setup();
    render(<OwnerList initialItems={items} />);
    await user.click(screen.getByRole('button', { name: 'Add a gift' }));
    await user.type(screen.getByLabelText('Name'), 'Wool socks');
    await user.type(screen.getByLabelText('Description'), 'Size medium');
    await user.type(screen.getByLabelText('Price (optional)'), '18.50');
    await user.click(screen.getByRole('button', { name: 'Add to list' }));
    expect(names()).toEqual(['Stoneware mug', 'Bird guide', 'Wool socks']);
    expect(screen.getByText('$18.50')).toBeInTheDocument();
  });

  it('points out each field that needs fixing', async () => {
    const user = userEvent.setup();
    render(<OwnerList initialItems={items} />);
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
    expect(names()).toHaveLength(2);
  });

  it('edits, reorders and removes items', async () => {
    const user = userEvent.setup();
    render(<OwnerList initialItems={items} />);

    await user.click(screen.getByRole('button', { name: 'Move Bird guide up' }));
    expect(names()).toEqual(['Bird guide', 'Stoneware mug']);
    expect(screen.getByRole('button', { name: 'Move Bird guide up' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Edit Stoneware mug' }));
    await user.clear(screen.getByLabelText('Name'));
    await user.type(screen.getByLabelText('Name'), 'Tall mug');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(names()).toEqual(['Bird guide', 'Tall mug']);

    await user.click(screen.getByRole('button', { name: 'Edit Bird guide' }));
    await user.click(screen.getByRole('button', { name: 'Remove from list' }));
    expect(names()).toEqual(['Tall mug']);
  });

  it('invites the owner to start when the list is empty', () => {
    render(<OwnerList initialItems={[]} />);
    expect(screen.getByText('Your list is empty. Add the first thing you’d love to get.')).toBeInTheDocument();
  });
});
