'use server';

import { getIP } from 'better-auth/api';
import { headers } from 'next/headers';
import { z } from 'zod';
import { openInvite } from '@/lib/auth';
import { createRateLimit } from '@/lib/rateLimit';

const tokenSchema = z.string().regex(/^[\w-]{43}$/).optional();

type OpenInviteResult = { success: true; name: string } | { success: false; tooMany?: true };

const allowLookup = createRateLimit({ max: 60, windowMs: 60_000 });

/** Anyone can call this. It reveals only the name on a link the caller already has. */
export async function openInviteLink(token?: string): Promise<OpenInviteResult> {
  // Read the same way as for sign-in limits. Caddy sets the header itself, so a
  // visitor can't make up an address, and one home's IPv6 network counts as one.
  const address = getIP(await headers(), {}) ?? 'unknown';
  if (!allowLookup(address)) return { success: false, tooMany: true };
  const parsed = tokenSchema.safeParse(token);
  const name = parsed.success ? await openInvite(parsed.data) : null;
  return name ? { success: true, name } : { success: false };
}
