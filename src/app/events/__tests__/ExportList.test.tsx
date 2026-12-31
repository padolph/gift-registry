/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { writeListFile } from '@/lib/giftList/listFile';
import { saveFile } from '@/lib/saveFile';
import { ExportList } from '../ExportList';

jest.mock('@/lib/saveFile', () => ({ ...jest.requireActual('@/lib/saveFile'), saveFile: jest.fn() }));

const items = [{ id: 'a', name: 'Mug', description: 'Blue', link: null, priceCents: 3200, comment: null }];

it('saves the list as a file', async () => {
  const user = userEvent.setup();
  render(<ExportList items={items} />);
  await user.click(screen.getByRole('button', { name: 'Download list' }));
  expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^gift-list-\d{4}-\d{2}-\d{2}\.json$/));
  expect(jest.mocked(saveFile).mock.calls[0]?.[0].size).toBe(new Blob([writeListFile(items)]).size);
});

it('copies the list', async () => {
  const user = userEvent.setup();
  render(<ExportList items={items} />);
  await user.click(screen.getByRole('button', { name: 'Copy list' }));
  expect(await navigator.clipboard.readText()).toBe(writeListFile(items));
  expect(screen.getByRole('status')).toHaveTextContent('Copied.');
});

it('has nothing to export from an empty list', () => {
  render(<ExportList items={[]} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByText('Your list is empty, so there’s nothing to export.')).toBeInTheDocument();
});
