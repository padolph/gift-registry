import { getViewer } from '@/lib/auth';
import { backup } from '@/lib/backup';
import { POST } from '../route';

jest.mock('@/lib/auth', () => ({ getViewer: jest.fn(), siteOrigin: () => 'https://gifts.example.com' }));

const viewer = { id: 'user-dad', name: 'Dad', isAdmin: true, sessionId: 's', signedInRecently: true };
const passphrase = 'correct horse battery';
const summary = { madeAt: '2027-01-01T00:00:00.000Z', people: 4, events: 2, youCanSignIn: true };

interface Options {
  origin?: string | null;
  length?: string | null;
}

async function send(step: string, fields: Record<string, string | Blob>, { origin = 'https://gifts.example.com', length = '1000' }: Options = {}) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  const request = new Request(`https://gifts.example.com/api/backup/${step}`, { method: 'POST', body });
  if (origin) request.headers.set('origin', origin);
  if (length) request.headers.set('content-length', length);
  return POST(request, { params: Promise.resolve({ step }) });
}
const calls = () => Object.values(backup).filter((call) => jest.mocked(call).mock.calls.length > 0);
const file = new Blob(['encrypted']);

beforeEach(() => {
  jest.mocked(getViewer).mockReset().mockResolvedValue(viewer);
  jest.spyOn(backup, 'create').mockReset().mockResolvedValue({ success: true, file: Buffer.from('encrypted') });
  jest.spyOn(backup, 'check').mockReset().mockResolvedValue({ success: true, summary });
  jest.spyOn(backup, 'restore').mockReset().mockResolvedValue({ success: true });
  jest.spyOn(backup, 'listCopies').mockReset();
});

describe('who can use it', () => {
  it.each(['create', 'check', 'restore'])('%s is closed to everyone but admins on this site', async (step) => {
    const fields = { passphrase, file };
    expect((await send(step, fields, { origin: 'https://evil.example' })).status).toBe(403);
    expect((await send(step, fields, { origin: null })).status).toBe(403);
    jest.mocked(getViewer).mockResolvedValue(null);
    expect((await send(step, fields)).status).toBe(401);
    jest.mocked(getViewer).mockResolvedValue({ ...viewer, isAdmin: false });
    const refused = await send(step, fields);
    expect(refused.status).toBe(404);
    expect(await refused.text()).toBe('');
    expect(calls()).toEqual([]);
  });

  it('refuses files that are too large, or of unknown size, before reading them', async () => {
    expect((await send('restore', { passphrase, file }, { length: String(26 * 1024 * 1024) })).status).toBe(413);
    expect((await send('restore', { passphrase, file }, { length: null })).status).toBe(413);
    expect(calls()).toEqual([]);
  });
});

it('sends a new backup as a download that is never cached', async () => {
  const response = await send('create', { passphrase });
  expect(await response.text()).toBe('encrypted');
  expect(response.headers.get('content-type')).toBe('application/octet-stream');
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(backup.create).toHaveBeenCalledWith(viewer, passphrase);
});

it('asks for a long enough passphrase', async () => {
  const response = await send('create', { passphrase: 'short' });
  expect(await response.json()).toMatchObject({ success: false, field: 'passphrase' });
  expect(calls()).toEqual([]);
});

it.each(['check', 'restore'] as const)('%s accepts a file or the name of a server copy', async (step) => {
  const call = step === 'check' ? backup.check : backup.restore;
  await send(step, { passphrase, file });
  expect(call).toHaveBeenLastCalledWith(viewer, { kind: 'file', file: Buffer.from('encrypted'), passphrase });
  await send(step, { copy: 'nightly-2027-01-01.db' });
  expect(call).toHaveBeenLastCalledWith(viewer, { kind: 'copy', name: 'nightly-2027-01-01.db' });
  const response = await send(step, { passphrase });
  expect(await response.json()).toMatchObject({ success: false });
  expect(call).toHaveBeenCalledTimes(2);
});

it('has no other steps, and passes on a request to sign in again', async () => {
  expect((await send('delete', { passphrase })).status).toBe(404);
  jest.mocked(backup.restore).mockResolvedValue({ success: false, code: 'SIGN_IN_AGAIN', error: 'Confirm' });
  expect(await (await send('restore', { copy: 'x' })).json()).toMatchObject({ code: 'SIGN_IN_AGAIN' });
});
