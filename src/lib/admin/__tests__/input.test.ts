import { eventSchema, parseInput, personSchema } from '../input';

const event = { name: 'Reunion', date: '2028-07-04', wrap: 'stars', listOwnerIds: 'everyone' };

it('tidies names', () => {
  expect(parseInput(personSchema, { name: '  Grandma   June ', isAdmin: false, partnerId: null })).toEqual({
    success: true,
    data: { name: 'Grandma June', isAdmin: false, partnerId: null },
  });
});

it.each([
  [{ name: ' ', isAdmin: false, partnerId: null }, 'name'],
  [{ name: 'x'.repeat(61), isAdmin: false, partnerId: null }, 'name'],
  [{ name: 'Zoe', isAdmin: 'yes', partnerId: null }, 'isAdmin'],
  [{ name: 'Zoe', isAdmin: false, partnerId: 7 }, 'partnerId'],
])('refuses a bad person %#', (value, field) => {
  expect(parseInput(personSchema, value)).toMatchObject({ success: false, field });
});

it.each([
  [{ ...event, name: '' }, 'name'],
  [{ ...event, date: '2027-02-30' }, 'date'],
  [{ ...event, date: '' }, 'date'],
  [{ ...event, wrap: 'plaid' }, 'wrap'],
  [{ ...event, listOwnerIds: [] }, 'listOwnerIds'],
])('refuses a bad event %#', (value, field) => {
  expect(parseInput(eventSchema, value)).toMatchObject({ success: false, field, error: expect.any(String) });
});

it('refuses something that is not a form at all', () => {
  expect(parseInput(eventSchema, null)).toEqual({ success: false, error: expect.any(String) });
});

it('accepts a good event', () => {
  expect(parseInput(eventSchema, event)).toEqual({ success: true, data: event });
});
