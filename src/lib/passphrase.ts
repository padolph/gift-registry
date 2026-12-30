import { z } from 'zod';

/** Protects a file that could end up anywhere, so it has to resist a lot of guessing. */
export const passphraseSchema = z
  .string()
  .min(12, 'Use at least 12 characters. A few random words work well.')
  .max(500, 'Use 500 characters or fewer.');
