import type { ItemInput } from '@/lib/itemInput';
import { findMatches } from '../duplicates';

const gift = (name: string, link: string | null = null): ItemInput => ({ name, link, description: '', priceCents: null, comment: null });
/** How the second gift compares to the first when it's already on the list. */
const compare = (old: ItemInput, added: ItemInput) => findMatches([old], [added])[0]?.kind ?? null;

describe('the same gift', () => {
  it.each([
    ['Stoneware mug', 'stoneware  MUG!'],
    ['Cat toys', 'Cat toy'],
    ['A crock pot', 'Crock pot'],
    ['⭐ Guitar capo', 'Guitar capo'],
    ['Café candle', 'Cafe candle'],
  ])('%s and %s', (a, b) => {
    expect(compare(gift(a), gift(b))).toBe('same');
  });

  it('has the same link and a similar name, whatever tracking the link has', () => {
    const link = 'https://www.shop.example/oil?id=5';
    expect(compare(gift('Garlic olive oil', link), gift('Olive oil', 'https://shop.example/oil/?utm_source=x&id=5&gclid=1#top'))).toBe('same');
  });

  it('has the same Amazon product number', () => {
    const [a, b] = ['https://www.amazon.com/Book-Nook-Kit/dp/B0FW4C2LVP/ref=sr_1_5?crid=2&keywords=nook', 'https://www.amazon.com/gp/aw/d/B0FW4C2LVP'];
    expect(compare(gift('Book nook', a), gift('Book nook kit', b))).toBe('same');
  });
});

describe('a gift that might be the same', () => {
  it.each([
    ['Cute lightweight dangle earrings', 'Fun lightweight dangle earrings'],
    ['Turtle', 'Turtle in natural colors'],
    ['Bandai creature model kits', 'Creature model kit'],
  ])('%s and %s', (a, b) => {
    expect(compare(gift(a), gift(b))).toBe('similar');
  });

  it('has the same link but another name, because a link can be a whole shop', () => {
    expect(compare(gift('Turtle', 'https://art.example/shop'), gift('Clay owl', 'https://art.example/shop/'))).toBe('similar');
  });

  it('has a link that differs only at the end, because that can be the product', () => {
    expect(compare(gift('Trousers', 'https://store.example/p?ID=1'), gift('Lace sweater', 'https://store.example/p?ID=2'))).toBe('similar');
  });

  it('has the same name but goes somewhere else', () => {
    expect(compare(gift('Earrings', 'https://a.example/1'), gift('Earrings', 'https://b.example/2'))).toBe('similar');
  });
});

describe('a different gift', () => {
  it.each([
    ['Candle warmer', 'Cranberry candle'],
    ['Clean House Wallflowers Fragrance Refill', 'Laundry Day Wallflowers Fragrance Refill'],
    ['Headphones', 'Headset holder'],
    ['🎁', '🧦'],
  ])('%s and %s', (a, b) => {
    expect(compare(gift(a), gift(b))).toBeNull();
  });

  it('is only from the same shop’s home page', () => {
    expect(compare(gift('Turtle', 'https://art.example/?a=1'), gift('Clay owl', 'https://art.example/?a=2'))).toBeNull();
  });
});

describe('a whole list', () => {
  it('finds the closest match, on the list first and then earlier in the import', () => {
    const list = [gift('Mug rack'), gift('Mug')];
    const added = [gift('Mug'), gift('Socks'), gift('Sock'), gift('Book')];
    expect(findMatches(list, added)).toEqual([
      { kind: 'same', where: 'list', item: list[1] },
      null,
      { kind: 'same', where: 'import', item: added[1] },
      null,
    ]);
  });

  it('recognizes everything when a list is imported onto itself', () => {
    const list = [gift('Mug', 'https://shop.example/m'), gift('Socks'), gift('🎁'), gift('靴下')];
    expect(findMatches(list, list).map((match) => match?.kind)).toEqual(Array(4).fill('same'));
  });
});
