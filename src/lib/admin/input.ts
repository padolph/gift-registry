import { z } from 'zod';
import { WRAPS } from '@/lib/wraps';
import { failure, type AdminFailure } from './result';

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const id = z.string().min(1).max(100);

export const personSchema = z.object({
  name: z.string().transform(tidy).pipe(z.string().min(1, 'Enter a name.').max(60, 'Use 60 characters or fewer.')),
  isAdmin: z.boolean(),
  /** Who they share their spending with. */
  partnerId: id.nullable(),
});
export type PersonInput = z.infer<typeof personSchema>;

export const eventSchema = z.object({
  name: z.string().transform(tidy).pipe(z.string().min(1, 'Enter a name.').max(80, 'Use 80 characters or fewer.')),
  date: z.iso.date('Choose a date.'),
  wrap: z.enum(WRAPS, 'Choose a wrapping paper.'),
  listOwnerIds: z.union([z.literal('everyone'), z.array(id).min(1).max(500)], 'Choose at least one person.'),
});
export type EventInput = z.infer<typeof eventSchema>;

export const idSchema = id;

type Parsed<T> = { success: true; data: T } | AdminFailure;

/** Checks what a browser sent and turns the first problem into a message for its field. */
export function parseInput<T>(schema: z.ZodType<T>, value: unknown): Parsed<T> {
  const result = schema.safeParse(value);
  if (result.success) return { success: true, data: result.data };
  const issue = result.error.issues[0];
  return failure(issue?.message ?? 'Check what you entered.', issue?.path[0]?.toString());
}
