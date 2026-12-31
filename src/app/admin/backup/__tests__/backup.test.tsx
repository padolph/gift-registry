/** @jest-environment jsdom */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { goToSignIn, requestBackup, requestCheck, requestRestore } from '../backupClient';
import { saveFile } from '@/lib/saveFile';
import { DownloadBackup } from '../DownloadBackup';
import { RestoreBackup } from '../RestoreBackup';

jest.mock('@/lib/passkeyClient', () => ({}));
jest.mock('@/lib/saveFile', () => ({ ...jest.requireActual('@/lib/saveFile'), saveFile: jest.fn() }));
jest.mock('../backupClient', () => ({
  requestBackup: jest.fn(),
  requestCheck: jest.fn(),
  requestRestore: jest.fn(),
  goToSignIn: jest.fn(),
}));

const passphrase = 'correct horse battery';
const summary = { madeAt: '2027-01-02T12:00:00.000Z', people: 4, events: 1, youCanSignIn: true };
const copy = { name: 'nightly-2027-01-02.db', kind: 'nightly' as const, madeAt: '2027-01-02T12:00:00.000Z' };

beforeEach(() => {
  jest.mocked(requestBackup).mockReset().mockResolvedValue({ success: true, file: new Blob(['x']) });
  jest.mocked(requestCheck).mockReset().mockResolvedValue({ success: true, summary });
  jest.mocked(requestRestore).mockReset().mockResolvedValue({ success: true });
  jest.mocked(goToSignIn).mockReset();
  jest.mocked(saveFile).mockReset();
});

describe('downloading a backup', () => {
  it('asks for the passphrase twice, then saves the file', async () => {
    const user = userEvent.setup();
    render(<DownloadBackup />);
    await user.type(screen.getByLabelText('Passphrase'), passphrase);
    await user.type(screen.getByLabelText('Passphrase again'), 'something else');
    await user.click(screen.getByRole('button', { name: 'Download backup' }));
    expect(screen.getByLabelText('Passphrase again')).toHaveAccessibleDescription('These don’t match.');
    expect(requestBackup).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Passphrase again'));
    await user.type(screen.getByLabelText('Passphrase again'), passphrase);
    await user.click(screen.getByRole('button', { name: 'Download backup' }));
    expect(requestBackup).toHaveBeenCalledWith(passphrase);
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^gift-registry-\d{4}-\d{2}-\d{2}\.backup$/));
    expect(screen.getByRole('status')).toHaveTextContent('Backup saved.');
    expect(screen.getByLabelText('Passphrase')).toHaveValue('');
  });

  it('wants a long passphrase', async () => {
    const user = userEvent.setup();
    render(<DownloadBackup />);
    await user.type(screen.getByLabelText('Passphrase'), 'short');
    await user.click(screen.getByRole('button', { name: 'Download backup' }));
    expect(screen.getByLabelText('Passphrase')).toHaveAccessibleDescription(/at least 12 characters/);
  });
});

describe('restoring', () => {
  it('shows what is in the file before replacing anything', async () => {
    const user = userEvent.setup();
    render(<RestoreBackup copies={[]} />);
    const file = new File(['x'], 'family.backup');
    await user.upload(screen.getByLabelText('Backup file'), file);
    await user.type(screen.getByLabelText('Passphrase for this file'), passphrase);
    await user.click(screen.getByRole('button', { name: 'Check this file' }));
    const source = { kind: 'file', file, passphrase };
    expect(requestCheck).toHaveBeenCalledWith(source);
    expect(await screen.findByText(/4 people and 1 event/)).toBeInTheDocument();
    expect(requestRestore).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Replace everything' }));
    expect(requestRestore).toHaveBeenCalledWith(source);
    expect(goToSignIn).toHaveBeenCalled();
  });

  it('can restore a copy from the server, or back out', async () => {
    const user = userEvent.setup();
    render(<RestoreBackup copies={[copy]} />);
    await user.click(screen.getByRole('button', { name: /^Restore the copy from/ }));
    expect(requestCheck).toHaveBeenCalledWith({ kind: 'copy', name: copy.name });
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('button', { name: 'Replace everything' })).not.toBeInTheDocument();
    expect(requestRestore).not.toHaveBeenCalled();
  });

  it('warns an admin who could not get back in', async () => {
    jest.mocked(requestCheck).mockResolvedValue({ success: true, summary: { ...summary, youCanSignIn: false } });
    const user = userEvent.setup();
    render(<RestoreBackup copies={[copy]} />);
    await user.click(screen.getByRole('button', { name: /^Restore the copy from/ }));
    expect(await screen.findByText(/You don’t have a passkey in this backup/)).toBeInTheDocument();
  });

  it('explains a file it can’t open, and asks for a file if there is none', async () => {
    jest.mocked(requestCheck).mockResolvedValue({ success: false, error: 'That passphrase is wrong, or the file is damaged.' });
    const user = userEvent.setup();
    render(<RestoreBackup copies={[]} />);
    await user.click(screen.getByRole('button', { name: 'Check this file' }));
    expect(screen.getByLabelText('Backup file')).toHaveAccessibleDescription('Choose a backup file.');
    await user.upload(screen.getByLabelText('Backup file'), new File(['x'], 'family.backup'));
    await user.type(screen.getByLabelText('Passphrase for this file'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Check this file' }));
    expect(await screen.findByText(/passphrase is wrong/)).toHaveRole('alert');
  });
});
