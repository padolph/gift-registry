/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { writeInstructions } from '@/lib/giftList/aiInstructions';
import { AiInstructions } from '../AiInstructions';

const names = ['Stoneware mug'];

it('copies instructions that name the gifts already on the list', async () => {
  const user = userEvent.setup();
  render(<AiInstructions names={names} />);
  await user.click(screen.getByRole('button', { name: 'Copy instructions' }));
  expect(await navigator.clipboard.readText()).toBe(writeInstructions(names));
  expect(screen.getByRole('status')).toHaveTextContent('Copied.');
});

it('shows the instructions to copy by hand when the browser won’t', async () => {
  const user = userEvent.setup();
  jest.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('No'));
  render(<AiInstructions names={names} />);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Copy instructions' }));
  expect(screen.getByRole('textbox', { name: 'Instructions' })).toHaveValue(writeInstructions(names));
  expect(screen.getByRole('status')).toHaveTextContent('Your browser didn’t allow copying.');
});

it('says what the AI service will see before anything is copied', () => {
  render(<AiInstructions names={names} />);
  expect(screen.getByText(/will see your document and the names of the gifts already on your list/)).toBeVisible();
});
