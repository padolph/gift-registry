'use server';

import { z } from 'zod';
import { openInvite } from '@/lib/auth';

const tokenSchema = z.string().regex(/^[\w-]{43}$/).optional();

type OpenInviteResult = { success: true; name: string } | { success: false };

/** Anyone can call this. It reveals only the name on a link the caller already has. */
export async function openInviteLink(token?: string): Promise<OpenInviteResult> {
  const parsed = tokenSchema.safeParse(token);
  const name = parsed.success ? await openInvite(parsed.data) : null;
  return name ? { success: true, name } : { success: false };
}
