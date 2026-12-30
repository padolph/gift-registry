import { formatEventDate } from '../dates';

describe('formatEventDate', () => {
  it('shows the calendar date without shifting it by time zone', () => {
    expect(formatEventDate('2027-12-25')).toBe('Saturday, December 25, 2027');
    expect(formatEventDate('2027-01-01')).toBe('Friday, January 1, 2027');
  });
});
