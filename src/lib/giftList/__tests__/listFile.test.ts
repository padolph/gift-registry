import { itemSchema } from '@/lib/itemInput';
import { readListFile, writeListFile } from '../listFile';

const file = (gifts: unknown, more = {}) => JSON.stringify({ format: 'gift-registry-list', version: 1, gifts, ...more });

function read(text: string) {
  const result = readListFile(text);
  if (!result.success) throw new Error(result.error);
  return result;
}
const readOne = (gift: object) => read(file([gift])).gifts[0];

describe('export', () => {
  const items = [
    { id: 'secret-id', name: '⭐ Mug “big”', description: 'Blue\nor green', link: 'https://shop.example/m?a=1&b=2', priceCents: 2499, comment: 'Not red' },
    { id: 'secret-id-2', name: 'Socks', description: '', link: null, priceCents: null, comment: null },
  ];

  it('holds only what the owner typed', () => {
    expect(JSON.parse(writeListFile(items))).toEqual({
      format: 'gift-registry-list',
      version: 1,
      gifts: [
        { name: '⭐ Mug “big”', description: 'Blue\nor green', link: 'https://shop.example/m?a=1&b=2', price: 24.99, comment: 'Not red' },
        { name: 'Socks', description: '', link: null, price: null, comment: null },
      ],
    });
    expect(writeListFile(items)).not.toContain('secret-id');
  });

  it('comes back exactly the same when imported', () => {
    const { gifts, skipped } = read(writeListFile(items));
    expect(skipped).toEqual([]);
    expect(gifts).toEqual(items.map(({ name, description, link, priceCents, comment }) => ({
      item: { name, description, link, priceCents, comment }, notes: [],
    })));
  });

  it.each([1, 10, 29, 1999, 2499, 111_10, 100_000_00])('keeps a price of %s cents exact', (priceCents) => {
    const [gift] = read(writeListFile([{ ...items[0]!, priceCents }])).gifts;
    expect(gift?.item.priceCents).toBe(priceCents);
  });
});

describe('import', () => {
  const plain = { name: 'Mug', description: '', link: null, priceCents: null, comment: null };

  it.each([
    ['a code block', `\`\`\`json\n${file([{ name: 'Mug' }])}\n\`\`\``],
    ['chat around it', `Sure! Here’s your list [1 gift]:\n\n${file([{ name: 'Mug' }])}\n\nWant {anything} else?`],
    ['only the gifts', '[{"name": "Mug"}]'],
    ['curly quotes and odd spaces', '{“format”: “gift-registry-list”,\u00a0“gifts”: [{“name”: “Mug”}]}'],
    ['a comma too many', '{"gifts": [{"name": "Mug",},]}'],
    ['a byte order mark', `\ufeff${file([{ name: 'Mug' }])}`],
  ])('reads a list with %s', (_what, text) => {
    expect(read(text).gifts).toEqual([{ item: plain, notes: [] }]);
  });

  it.each([
    ['', 'Paste a list first, or choose a file.'],
    ['   ', 'Paste a list first, or choose a file.'],
    ['Mug, socks and a book', 'This doesn’t look like a gift list.'],
    ['{"gifts": "Mug"}', 'This doesn’t look like a gift list.'],
    ['{"gifts": [{"name": "Mug"}, {"na', 'This doesn’t look like a gift list.'],
    [file([]), 'There are no gifts in this list.'],
    [file([{ name: 'Mug' }], { version: 2 }), 'This list came from a newer version of the app.'],
    [file(Array(201).fill({ name: 'Mug' })), 'A list can have up to 200 gifts.'],
    ['x'.repeat(2_000_001), 'This is too big to be a gift list.'],
  ])('explains what is wrong with %#', (text, error) => {
    expect(readListFile(text)).toEqual({ success: false, error: expect.stringContaining(error) });
  });

  it.each([
    [24.5, 2450], ['24.50', 2450], ['$1,250', 125000], [19.99, 1999], [0, 0], [null, null], ['', null], [undefined, null],
  ])('reads a price of %p', (price, priceCents) => {
    expect(readOne({ name: 'Mug', price })).toEqual({ item: { ...plain, priceCents }, notes: [] });
  });

  it.each(['about 20', '20-30', -5, 1e9, { amount: 5 }])('leaves out a price it can’t read, and says so: %p', (price) => {
    expect(readOne({ name: 'Mug', price })).toEqual({ item: plain, notes: [expect.stringContaining('price')] });
  });

  it.each([
    ['https://shop.example/mug', 'https://shop.example/mug'],
    [' <https://shop.example/mug> ', 'https://shop.example/mug'],
    ['[shop.example](https://shop.example/mug_(blue))', 'https://shop.example/mug_(blue)'],
  ])('reads the link %s', (link, expected) => {
    expect(readOne({ name: 'Mug', link })).toEqual({ item: { ...plain, link: expected }, notes: [] });
  });

  it.each(['shop.example/mug', 'javascript:alert(1)', 'N/A', 'https://me:pass@shop.example', `https://shop.example/${'x'.repeat(2000)}`])(
    'leaves out a link that isn’t safe or complete, and says so: %s',
    (link) => {
      expect(readOne({ name: 'Mug', link })).toEqual({ item: plain, notes: [expect.stringContaining('link')] });
    },
  );

  it('keeps a long name by moving it to the description', () => {
    const name = `Lab-grown sapphire ${'and white sapphire '.repeat(8)}earrings`;
    const gift = readOne({ name, description: 'Also in green' });
    expect(gift?.item.name.length).toBeLessThanOrEqual(120);
    expect(gift?.item.name).toMatch(/^Lab-grown sapphire .*…$/);
    expect(gift?.item.description).toBe(`${name}. Also in green`);
    expect(gift?.notes).toEqual(['The name was too long, so the full name is in the description.']);
  });

  it('cuts other long text short, and says so', () => {
    const gift = readOne({ name: 'Mug', description: 'd '.repeat(400), comment: 'c '.repeat(900) });
    expect(gift?.notes).toEqual([
      'The description was too long, so the end is missing.',
      'The comment was too long, so the end is missing.',
    ]);
    expect(itemSchema.safeParse(gift?.item).success).toBe(true);
  });

  it('skips a gift without a name, and says which', () => {
    expect(read(file([{ name: 'Mug' }, { name: ' ', description: 'Blue' }, 'Socks', null]))).toMatchObject({
      gifts: [{ item: plain }],
      skipped: ['Gift 2 has no name.', 'Gift 3 has no name.', 'Gift 4 has no name.'],
    });
  });

  it('ignores fields it doesn’t know, and always gives the server something it accepts', () => {
    const gift = readOne({ name: 12, description: ['x'], comment: 7, ownerId: 'someone', __proto__: { admin: true } });
    expect(gift?.item).toEqual({ ...plain, name: '12', comment: '7' });
    expect(itemSchema.parse(gift?.item)).toEqual(gift?.item);
  });
});
