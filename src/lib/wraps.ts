/** Each event picks a wrapping paper, which sets its pattern and accent color. */
export const WRAPS = ['confetti', 'pine', 'stripe', 'stars'] as const;
export type Wrap = (typeof WRAPS)[number];
