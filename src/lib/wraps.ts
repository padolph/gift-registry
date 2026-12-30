/** Each event picks a wrapping paper, which sets its pattern and accent color. */
export const WRAPS = ['confetti', 'pine', 'stripe', 'stars'] as const;
export const WRAP_NAMES: Record<(typeof WRAPS)[number], string> = {
  confetti: 'Confetti',
  pine: 'Pine',
  stripe: 'Stripes',
  stars: 'Stars',
};
export type Wrap = (typeof WRAPS)[number];
