/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createPasskey, signInWithPasskey } from '@/lib/passkeyClient';
import { removePasskeyAction } from '../actions';
import { PasskeyManager } from '../PasskeyManager';

const refresh = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
jest.mock('../actions', () => ({ removePasskeyAction: jest.fn() }));
jest.mock('@/lib/passkeyClient', () => ({ createPasskey: jest.fn(), signInWithPasskey: jest.fn() }));

const phone = { id: 'p1', name: 'iPhone', detail: 'Added December 1, 2026' };
const laptop = { id: 'p2', name: 'Mac', detail: 'Added December 2, 2026' };

beforeEach(() => jest.clearAllMocks());

describe('PasskeyManager', () => {
  it('does not offer to remove the only passkey', () => {
    render(<PasskeyManager passkeys={[phone]} />);
    expect(screen.queryByRole('button', { name: /Remove/ })).not.toBeInTheDocument();
  });

  it('removes a passkey only after a warning', async () => {
    jest.mocked(removePasskeyAction).mockResolvedValue({ success: true });
    render(<PasskeyManager passkeys={[phone, laptop]} />);
    await userEvent.click(screen.getByRole('button', { name: /Remove Mac/ }));
    expect(removePasskeyAction).not.toHaveBeenCalled();
    expect(screen.getByText(/other devices will be signed out/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove passkey' }));
    expect(removePasskeyAction).toHaveBeenCalledWith('p2');
    expect(refresh).toHaveBeenCalled();
  });

  it('asks who it is when the sign-in is old, then lets them continue', async () => {
    jest.mocked(createPasskey).mockResolvedValueOnce({ success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm it’s you.' });
    jest.mocked(signInWithPasskey).mockResolvedValue({ success: true });
    render(<PasskeyManager passkeys={[phone]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add a passkey' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm it’s you' }));
    expect(signInWithPasskey).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add a passkey' })).toBeEnabled();
    expect(screen.getByRole('alert')).toBeEmptyDOMElement();
  });
});
