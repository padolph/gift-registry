import { formatCents, parsePrice } from '../money';

describe('formatCents', () => {
  it.each([
    [4250, '$42.50'],
    [4000, '$40'],
    [0, '$0'],
    [5, '$0.05'],
    [123456, '$1,234.56'],
  ])('shows %i cents as %s', (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });
});

describe('parsePrice', () => {
  it.each([
    ['42.50', 4250],
    ['42.5', 4250],
    ['$42', 4200],
    ['1,234.56', 123456],
    [' 19.99 ', 1999],
    ['0', 0],
    ['', null],
    ['   ', null],
  ])('reads "%s" as %s', (text, cents) => {
    expect(parsePrice(text)).toEqual({ valid: true, cents });
  });

  it.each(['abc', '-5', '1.234', '12.3.4', '1e5', '1,23', '99999999'])('rejects "%s"', (text) => {
    expect(parsePrice(text)).toEqual({ valid: false });
  });
});
