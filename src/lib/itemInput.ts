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

/** Checks an item that a browser sent. The form explains mistakes; this only refuses them. */
export const itemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  link: optionalText(2000).refine((link) => link === null || safeLink(link) !== null),
  priceCents: z.int().min(0).max(MAX_CENTS).nullable(),
  comment: optionalText(500),
});

export type ItemInput = z.infer<typeof itemSchema>;
