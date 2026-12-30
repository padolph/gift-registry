import { headers } from 'next/headers';
import { openInvite } from '@/lib/auth';
import { openInviteLink } from '../actions';

jest.mock('next/headers', () => ({ headers: jest.fn() }));
jest.mock('@/lib/auth', () => ({ openInvite: jest.fn() }));

const from = (address: string) => jest.mocked(headers).mockResolvedValue(new Headers({ 'x-forwarded-for': address }) as never);
const token = 'a'.repeat(43);

beforeEach(() => {
  jest.mocked(openInvite).mockReset().mockResolvedValue('Nora');
});

it('stops looking up links for an address that tries too many', async () => {
  from('203.0.113.1');
  for (let i = 0; i < 60; i += 1) expect(await openInviteLink(token)).toEqual({ success: true, name: 'Nora' });
  expect(await openInviteLink(token)).toEqual({ success: false, tooMany: true });
  expect(openInvite).toHaveBeenCalledTimes(60);
  from('203.0.113.2');
  expect(await openInviteLink(token)).toEqual({ success: true, name: 'Nora' });
});

it('counts every address in one home’s IPv6 network together', async () => {
  for (let i = 0; i < 60; i += 1) {
    from(`2001:db8:1:1::${(i + 1).toString(16)}`);
    expect(await openInviteLink(token)).toEqual({ success: true, name: 'Nora' });
  }
  from('2001:db8:1:1:ffff::1');
  expect(await openInviteLink(token)).toEqual({ success: false, tooMany: true });
  from('2001:db8:1:2::1');
  expect(await openInviteLink(token)).toEqual({ success: true, name: 'Nora' });
});

it('never looks up something that isn’t a token', async () => {
  from('203.0.113.3');
  expect(await openInviteLink({ not: 'a token' } as never)).toEqual({ success: false });
  expect(openInvite).not.toHaveBeenCalled();
});
