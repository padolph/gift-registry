import { z } from 'zod';
import { safeLink } from './links';
import { MAX_CENTS } from './money';

/** The most characters in each field, and the most items on a list. */
export const itemLimits = { name: 120, description: 500, link: 2000, comment: 1000, items: 200 } as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((text) => text || null);

/** A price in whole cents, or nothing. */
export const priceSchema = z.int().min(0).max(MAX_CENTS).nullable();

/** Checks an item that a browser sent. The form explains mistakes; this only refuses them. */
export const itemSchema = z.object({
  name: z.string().trim().min(1).max(itemLimits.name),
  /** Empty when there isn't one. */
  description: z.string().trim().max(itemLimits.description),
  link: optionalText(itemLimits.link).refine((link) => link === null || safeLink(link) !== null),
  priceCents: priceSchema,
  comment: optionalText(itemLimits.comment),
});

/** Checks a cash gift that a browser sent. */
export const cashGiftSchema = z.object({
  amountCents: z.int().min(1).max(MAX_CENTS),
  note: optionalText(500),
});

export type CashGiftInput = z.infer<typeof cashGiftSchema>;
/** Gifts to add all at once. */
export const itemsSchema = z.array(itemSchema).min(1).max(itemLimits.items);

export type ItemInput = z.infer<typeof itemSchema>;
