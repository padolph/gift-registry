import { safeLink } from '../links';

describe('safeLink', () => {
  it('returns the address and a short store name for web links', () => {
    expect(safeLink('https://www.store.example/mug?id=1')).toEqual({
      href: 'https://www.store.example/mug?id=1',
      host: 'store.example',
    });
    expect(safeLink('http://store.example')?.host).toBe('store.example');
  });

  it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,hi',
    'file:///etc/passwd',
    '//store.example',
    'not a link',
    'https://user:secret@store.example/',
    '',
    null,
  ])('rejects %s', (value) => {
    expect(safeLink(value)).toBeNull();
  });
});
