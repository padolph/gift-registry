import { itemSchema } from '../itemInput';

const item = { name: 'Mug', description: 'Blue', link: null, priceCents: null, comment: null };

it('tidies text and turns blank optional text into nothing', () => {
  expect(itemSchema.parse({ ...item, name: '  Mug ', link: ' ', comment: ' ' })).toEqual(item);
});

it.each([
  { ...item, name: ' ' },
  { ...item, name: 'x'.repeat(121) },
  { ...item, description: '' },
  { ...item, link: 'javascript:alert(1)' },
  { ...item, link: 'https://user:pass@shop.example' },
  { ...item, link: `https://shop.example/${'x'.repeat(2000)}` },
  { ...item, priceCents: -1 },
  { ...item, priceCents: 10.5 },
  { ...item, priceCents: 100_000_01 },
  { ...item, comment: 'x'.repeat(501) },
  null,
])('refuses a bad item %#', (value) => {
  expect(itemSchema.safeParse(value).success).toBe(false);
});
