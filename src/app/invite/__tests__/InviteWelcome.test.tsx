/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createPasskey, openPage } from '@/lib/passkeyClient';
import { openInviteLink } from '../actions';
import { InviteWelcome } from '../InviteWelcome';

jest.mock('../actions', () => ({ openInviteLink: jest.fn() }));
jest.mock('@/lib/passkeyClient', () => ({ createPasskey: jest.fn(), openPage: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  window.history.replaceState(null, '', '/invite#secret-token');
  jest.mocked(openInviteLink).mockResolvedValue({ success: true, name: 'Nora' });
});

describe('InviteWelcome', () => {
  it('greets the person, hides the link and creates their passkey', async () => {
    jest.mocked(createPasskey).mockResolvedValue({ success: true });
    render(<InviteWelcome />);
    expect(await screen.findByRole('heading', { name: 'Hi, Nora' })).toBeInTheDocument();
    expect(openInviteLink).toHaveBeenCalledTimes(1);
    expect(openInviteLink).toHaveBeenCalledWith('secret-token');
    expect(window.location.hash).toBe('');

    await userEvent.click(screen.getByRole('button', { name: 'Create my passkey' }));
    expect(createPasskey).toHaveBeenCalledWith({ fromInvite: true });
    expect(openPage).toHaveBeenCalledWith('/account');
  });

  it('lets the person try again after cancelling', async () => {
    jest.mocked(createPasskey).mockResolvedValue({ success: false, error: 'No passkey was created.' });
    render(<InviteWelcome />);
    await userEvent.click(await screen.findByRole('button', { name: 'Create my passkey' }));
    expect(screen.getByRole('alert')).toHaveTextContent('No passkey was created.');
    expect(screen.getByRole('button', { name: 'Create my passkey' })).toBeEnabled();
    expect(openPage).not.toHaveBeenCalled();
  });

  it('explains a link that doesn’t work', async () => {
    jest.mocked(openInviteLink).mockResolvedValue({ success: false });
    render(<InviteWelcome />);
    expect(await screen.findByRole('heading', { name: 'This link doesn’t work' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
