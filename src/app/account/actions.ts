'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { removePasskey, requireViewer, signOutOtherDevices, type AccountResult } from '@/lib/auth';

export async function removePasskeyAction(id: string): Promise<AccountResult> {
  const viewer = await requireViewer();
  const parsed = z.string().min(1).max(100).safeParse(id);
  if (!parsed.success) return { success: false, error: 'That passkey can’t be removed.' };
  const result = await removePasskey(viewer, parsed.data);
  revalidatePath('/account');
  return result;
}

export async function signOutOtherDevicesAction(): Promise<AccountResult> {
  await signOutOtherDevices(await requireViewer());
  return { success: true };
}
