/** Formats a calendar date such as "2027-12-25". Time zones never shift the day. */
export function formatEventDate(isoDate: string): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}
