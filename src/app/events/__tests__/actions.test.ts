import { requireViewer } from '@/lib/auth';
import { AccessError, registry } from '@/lib/registry';
import * as actions from '../actions';

jest.mock('next/cache', () => ({ revalidatePath: jest.fn() }));
jest.mock('@/lib/auth', () => ({ requireViewer: jest.fn() }));

const viewer = { id: 'user-nora', name: 'Nora', isAdmin: false, sessionId: 's', signedInRecently: false };
const item = { name: 'Mug', description: 'Blue', link: null, priceCents: null, comment: null };
const calls = () => Object.values(registry).filter((call) => jest.mocked(call).mock.calls.length > 0);

beforeEach(() => {
  jest.mocked(requireViewer).mockReset().mockResolvedValue(viewer);
  for (const name of Object.keys(registry) as (keyof typeof registry)[]) jest.spyOn(registry, name).mockReset();
});

const everyAction = Object.entries(actions) as [string, (...args: unknown[]) => Promise<unknown>][];

it.each(everyAction)('%s does nothing for someone who is not signed in', async (_name, action) => {
  jest.mocked(requireViewer).mockRejectedValue(new Error('NEXT_REDIRECT'));
  await expect(action('item', item)).rejects.toThrow('NEXT_REDIRECT');
  expect(calls()).toEqual([]);
});

it.each(everyAction)('%s does not pass on made-up input', async (_name, action) => {
  await action({ id: 'x' }, item).catch(() => null);
  if (action.length > 1) await action('item', { name: 1 }).catch(() => null);
  expect(calls()).toEqual([]);
});

it('acts as the signed-in person and passes on only known fields', async () => {
  jest.mocked(registry.addItem).mockResolvedValue({ success: true });
  await actions.addItemAction('event', { ...item, ownerId: 'user-theo' } as typeof item);
  expect(registry.addItem).toHaveBeenCalledWith('user-nora', 'event', item);
});

it('passes on imported gifts with only known fields, and refuses them all if one is bad', async () => {
  jest.mocked(registry.addItems).mockResolvedValue({ success: true });
  await actions.addItemsAction('event', [{ ...item, ownerId: 'user-theo' } as typeof item, item]);
  expect(registry.addItems).toHaveBeenCalledWith('user-nora', 'event', [item, item]);
  jest.mocked(registry.addItems).mockClear();
  for (const bad of [[], [item, { ...item, link: 'javascript:alert(1)' }], Array(201).fill(item)]) {
    await expect(actions.addItemsAction('event', bad)).rejects.toThrow();
  }
  expect(registry.addItems).not.toHaveBeenCalled();
});

it('passes on a cash gift from the signed-in person', async () => {
  jest.mocked(registry.setCashGift).mockResolvedValue({ success: true });
  const gift = { amountCents: 6000, note: 'Salon', giverId: 'user-theo' };
  expect(await actions.setCashGiftAction('event', 'user-theo', gift)).toEqual({ success: true });
  expect(registry.setCashGift).toHaveBeenCalledWith('user-nora', 'event', 'user-theo', { amountCents: 6000, note: 'Salon' });
});

it('gives the same answer for anything that is missing or off limits', async () => {
  jest.mocked(registry.removeItem).mockRejectedValue(new AccessError());
  expect(await actions.removeItemAction('item')).toEqual({
    success: false,
    error: 'That isn’t there any more. Reload the page and try again.',
  });
});
