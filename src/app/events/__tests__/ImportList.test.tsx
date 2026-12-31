/** @jest-environment jsdom */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ItemInput } from '@/lib/itemInput';
import { addItemsAction } from '../actions';
import { ImportList } from '../ImportList';

jest.mock('@/lib/passkeyClient', () => ({}));
jest.mock('../actions', () => ({ addItemsAction: jest.fn() }));

const plain = { description: '', link: null, priceCents: null, comment: null };
const onList: ItemInput[] = [
  { ...plain, name: 'Stoneware mug' },
  { ...plain, name: 'Cute dangle earrings', comment: 'Gold tone' },
];
const gifts = [
  { name: 'Wool socks', description: 'Medium', link: 'https://www.shop.example/socks?from=x', price: 18.5, comment: 'Not red' },
  { name: 'Stoneware mug' },
  { name: 'Fun dangle earrings', description: 'Light ones' },
  { name: 'Lamp', price: 'cheap' },
  { description: 'No name' },
];
const text = JSON.stringify({ format: 'gift-registry-list', version: 1, gifts });

const box = () => screen.getByLabelText('List to import');
const tick = (name: string) => screen.getByRole('checkbox', { name });

async function review(pasted = text) {
  const user = userEvent.setup();
  render(<ImportList eventId="event" listHref="/list" items={onList} />);
  await user.click(box());
  await user.paste(pasted);
  await user.click(screen.getByRole('button', { name: 'Review gifts' }));
  return user;
}

beforeEach(() => jest.mocked(addItemsAction).mockReset().mockResolvedValue({ success: true }));

it('offers the AI instructions only while there is nothing to review', async () => {
  const user = await review();
  expect(screen.queryByRole('button', { name: 'Copy instructions' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByRole('button', { name: 'Copy instructions' })).toBeInTheDocument();
});

it('shows what was found, and saves nothing yet', async () => {
  await review();
  expect(screen.getByRole('heading', { name: 'Review 4 gifts' })).toHaveFocus();
  expect(tick('Wool socks')).toBeChecked();
  expect(tick('Lamp')).toBeChecked();
  expect(tick('Stoneware mug')).not.toBeChecked();
  expect(tick('Fun dangle earrings')).not.toBeChecked();
  expect(screen.getByText('shop.example')).toBeInTheDocument();
  expect(screen.getByText('$18.50')).toBeInTheDocument();
  expect(screen.getByText('The price couldn’t be read, so it’s left out.')).toBeInTheDocument();
  expect(screen.getByText('Gift 5 has no name.')).toBeInTheDocument();
  expect(addItemsAction).not.toHaveBeenCalled();
});

it('puts possible matches first, beside the gift they may repeat', async () => {
  await review();
  const groups = screen.getAllByRole('region').map((region) => within(region).getByRole('heading').textContent);
  expect(groups).toEqual(['Might be a repeat', 'New', 'Already on your list']);
  const similar = within(screen.getByRole('region', { name: 'Might be a repeat' }));
  expect(similar.getByText('Light ones')).toBeInTheDocument();
  expect(similar.getByText('On your list now:')).toBeInTheDocument();
  expect(similar.getByText('Cute dangle earrings')).toBeInTheDocument();
  expect(similar.getByText('“Gold tone”')).toBeInTheDocument();
});

it('adds only the ticked gifts, in their original order', async () => {
  const user = await review();
  await user.click(tick('Fun dangle earrings'));
  await user.click(tick('Lamp'));
  await user.click(screen.getByRole('button', { name: 'Add 2 gifts' }));
  expect(addItemsAction).toHaveBeenCalledWith('event', [
    { name: 'Wool socks', description: 'Medium', link: 'https://www.shop.example/socks?from=x', priceCents: 1850, comment: 'Not red' },
    { ...plain, name: 'Fun dangle earrings', description: 'Light ones' },
  ]);
  await waitFor(() => expect(screen.getByRole('heading', { name: '2 gifts added' })).toHaveFocus());
  expect(screen.getByRole('link', { name: 'See your list' })).toHaveAttribute('href', '/list');
});

it('has nothing to add until something is ticked', async () => {
  const user = await review(JSON.stringify([{ name: 'Stoneware mug' }]));
  expect(screen.getByRole('button', { name: 'Add 0 gifts' })).toBeDisabled();
  await user.click(tick('Stoneware mug'));
  expect(screen.getByRole('button', { name: 'Add 1 gift' })).toBeEnabled();
});

it('points out a gift that is in the import twice', async () => {
  await review(JSON.stringify([{ name: 'Lamp' }, { name: 'lamp', description: 'Brass' }]));
  expect(screen.getByRole('checkbox', { name: 'Lamp' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: 'lamp' })).not.toBeChecked();
  expect(screen.getByRole('region', { name: 'Already in this import' })).toBeInTheDocument();
});

it('keeps a gift that is only similar to another one in the same import', async () => {
  await review(JSON.stringify([{ name: 'Fox pin' }, { name: 'Fox pin set' }]));
  expect(screen.getByRole('region', { name: 'Might be a repeat' })).toHaveTextContent('Earlier in this import:');
  expect(tick('Fox pin set')).toBeChecked();
});

it('explains text it can’t read, and keeps it', async () => {
  await review('mug and socks');
  expect(box()).toHaveFocus();
  expect(box()).toHaveValue('mug and socks');
  expect(box()).toHaveAccessibleDescription(/doesn’t look like a gift list/);
});

it('reads a file', async () => {
  // The pretend browser in these tests has no File.text().
  const file = Object.assign(new File([text], 'list.json', { type: 'application/json' }), { text: () => Promise.resolve(text) });
  const user = userEvent.setup();
  render(<ImportList eventId="event" listHref="/list" items={onList} />);
  await user.upload(screen.getByLabelText('Or choose a file'), file);
  expect(await screen.findByRole('heading', { name: 'Review 4 gifts' })).toBeInTheDocument();
});

it('keeps the review when saving fails, and goes back with the text still there', async () => {
  jest.mocked(addItemsAction).mockResolvedValue({ success: false, error: 'A list can have up to 200 gifts, and yours has 199.' });
  const user = await review();
  await user.click(screen.getByRole('button', { name: 'Add 2 gifts' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('up to 200 gifts');
  expect(tick('Wool socks')).toBeChecked();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(box()).toHaveValue(text);
});

it('shows imported text as plain text', async () => {
  await review(JSON.stringify([{ name: '<img src=x onerror=alert(1)>', comment: '<b>Hi</b>' }]));
  expect(document.querySelector('img, b')).toBeNull();
  expect(tick('<img src=x onerror=alert(1)>')).toBeInTheDocument();
});
