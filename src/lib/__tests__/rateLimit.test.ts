import { createRateLimit } from '../rateLimit';

const minute = 60_000;

it('allows a set number of tries per address, then opens again', () => {
  const allow = createRateLimit({ max: 3, windowMs: minute });
  expect([1, 2, 3, 4].map(() => allow('a', 0))).toEqual([true, true, true, false]);
  expect(allow('b', 0)).toBe(true);
  expect(allow('a', minute - 1)).toBe(false);
  expect(allow('a', minute)).toBe(true);
});

it('forgets old addresses, so it can’t be used to fill the memory', () => {
  const allow = createRateLimit({ max: 1, windowMs: minute, maxKeys: 100 });
  for (let i = 0; i < 1000; i += 1) allow(`address-${i}`, 0);
  expect(allow.size()).toBeLessThanOrEqual(100);
  expect(allow('new', minute * 2)).toBe(true);
  expect(allow.size()).toBe(1);
});
