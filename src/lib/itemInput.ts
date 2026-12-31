import { z } from 'zod';
import { safeLink } from './links';
import { MAX_CENTS } from './money';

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
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  link: optionalText(2000).refine((link) => link === null || safeLink(link) !== null),
  priceCents: priceSchema,
  comment: optionalText(500),
});

/** Checks a cash gift that a browser sent. */
export const cashGiftSchema = z.object({
  amountCents: z.int().min(1).max(MAX_CENTS),
  note: optionalText(500),
});

export type CashGiftInput = z.infer<typeof cashGiftSchema>;
export type ItemInput = z.infer<typeof itemSchema>;
