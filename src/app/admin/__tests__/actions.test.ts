import { admin } from '@/lib/admin';
import { requireAdminViewer } from '@/lib/auth';
import * as actions from '../actions';

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('@/lib/auth', () => ({
  requireAdminViewer: jest.fn(),
  inviteLink: (token: string) => `https://gifts.example.com/invite#${token}`,
}));

const viewer = { id: 'user-dad', name: 'Dad', isAdmin: true, sessionId: 's', signedInRecently: true };
const calls = () => Object.values(admin).filter((call) => jest.mocked(call).mock.calls.length > 0);

beforeEach(() => {
  jest.mocked(requireAdminViewer).mockReset().mockResolvedValue(viewer);
  for (const name of Object.keys(admin) as (keyof typeof admin)[]) jest.spyOn(admin, name).mockReset();
});

const everyAction = Object.entries(actions) as [string, (...args: unknown[]) => Promise<unknown>][];

it.each(everyAction)('%s does nothing for someone who is not an admin', async (_name, action) => {
  jest.mocked(requireAdminViewer).mockRejectedValue(new Error('NEXT_HTTP_ERROR_FALLBACK;404'));
  await expect(action('user-theo', true)).rejects.toThrow('404');
  expect(calls()).toEqual([]);
});

it.each(everyAction)('%s does not pass on made-up input', async (_name, action) => {
  await action({ id: 'x' }, { name: 1 }).catch(() => null);
  expect(calls()).toEqual([]);
});

it('turns a token into a link and sends nothing else back', async () => {
  jest.mocked(admin.addPerson).mockResolvedValue({ success: true, id: 'new', token: 'abc' });
  expect(await actions.addPersonAction({ name: ' Zoe ', isAdmin: false, partnerId: null })).toEqual({
    success: true,
    link: 'https://gifts.example.com/invite#abc',
  });
  expect(admin.addPerson).toHaveBeenCalledWith(viewer, { name: 'Zoe', isAdmin: false, partnerId: null });
});
