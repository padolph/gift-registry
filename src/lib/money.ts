export type ParsedPrice = { valid: true; cents: number | null } | { valid: false };

export const MAX_CENTS = 100_000_00;

export function formatCents(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

/** Reads a typed price as whole cents. A blank field is valid and means "no price". */
export function parsePrice(text: string): ParsedPrice {
  const trimmed = text.trim().replace(/^\$/, '');
  if (trimmed === '') return { valid: true, cents: null };

  const [whole = '', fraction, ...rest] = trimmed.split('.');
  const wholeIsValid = /^\d{1,7}$/.test(whole) || /^\d{1,3},\d{3}$/.test(whole);
  const fractionIsValid = fraction === undefined || /^\d{1,2}$/.test(fraction);
  if (!wholeIsValid || !fractionIsValid || rest.length > 0) return { valid: false };

  const cents = Number(whole.replace(',', '')) * 100 + Number((fraction ?? '').padEnd(2, '0'));
  return cents <= MAX_CENTS ? { valid: true, cents } : { valid: false };
}
