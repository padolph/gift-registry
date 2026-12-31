import { cashGiftSchema, itemSchema } from '../itemInput';

const item = { name: 'Mug', description: 'Blue', link: null, priceCents: null, comment: null };

it('tidies text and turns blank optional text into nothing', () => {
  expect(itemSchema.parse({ ...item, name: '  Mug ', link: ' ', comment: ' ' })).toEqual(item);
});

it('accepts a gift without a description', () => {
  expect(itemSchema.parse({ ...item, description: ' ' })).toEqual({ ...item, description: '' });
});

it.each([
  { ...item, name: ' ' },
  { ...item, name: 'x'.repeat(121) },
  { ...item, description: 'x'.repeat(501) },
  { ...item, description: null },
  { ...item, link: 'javascript:alert(1)' },
  { ...item, link: 'https://user:pass@shop.example' },
  { ...item, link: `https://shop.example/${'x'.repeat(2000)}` },
  { ...item, priceCents: -1 },
  { ...item, priceCents: 10.5 },
  { ...item, priceCents: 100_000_01 },
  { ...item, comment: 'x'.repeat(1001) },
  null,
])('refuses a bad item %#', (value) => {
  expect(itemSchema.safeParse(value).success).toBe(false);
});

it('accepts a cash gift with or without a note', () => {
  expect(cashGiftSchema.parse({ amountCents: 6000, note: ' Salon day\nand a car wash ' })).toEqual({
    amountCents: 6000,
    note: 'Salon day\nand a car wash',
  });
  expect(cashGiftSchema.parse({ amountCents: 1, note: ' ' })).toEqual({ amountCents: 1, note: null });
});

it.each([
  { amountCents: 0, note: null },
  { amountCents: null, note: null },
  { amountCents: -5, note: null },
  { amountCents: 10.5, note: null },
  { amountCents: 100_000_01, note: null },
  { amountCents: 100, note: 'x'.repeat(501) },
])('refuses a bad cash gift %#', (value) => {
  expect(cashGiftSchema.safeParse(value).success).toBe(false);
});
