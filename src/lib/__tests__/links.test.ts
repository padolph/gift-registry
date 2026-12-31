import { safeLink } from '../links';

describe('safeLink', () => {
  it.each(['https://www.store.example/mug?id=1', 'http://store.example'])('accepts %s', (value) => {
    expect(safeLink(value)).toBe(value);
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
