import { passkeyClient } from '@better-auth/passkey/client';
import { createAuthClient } from 'better-auth/client';

export type PasskeyResult = { success: true } | { success: false; error: string; code?: string };

const client = createAuthClient({ plugins: [passkeyClient()] });

const MESSAGES = new Map([
  ['INVITE_NOT_VALID', 'This link has expired or was already used. Ask your family’s admin for a new one.'],
  ['ALREADY_SIGNED_IN', 'Someone is already signed in here. Sign out first, then open the link again.'],
  ['SIGN_IN_AGAIN', 'Confirm it’s you, then try again.'],
  ['PASSKEY_NOT_FOUND', 'That passkey no longer works here. Ask your family’s admin for a new link.'],
  ['ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED', 'This device already has a passkey for you.'],
]);

interface Failure {
  code?: string;
  status: number;
}

function toResult(error: Failure | null | undefined, cancelled: string): PasskeyResult {
  if (!error) return { success: true };
  const { code, status } = error;
  const known = MESSAGES.get(code ?? '');
  if (known) return { success: false, code, error: known };
  if (status === 429) return { success: false, error: 'Too many tries. Wait a minute, then try again.' };
  // Browsers report a cancelled, timed-out or missing passkey the same way.
  const fromBrowser = code === 'AUTH_CANCELLED' || code === 'UNKNOWN_ERROR' || code?.startsWith('ERROR_');
  return { success: false, error: fromBrowser ? cancelled : 'Something went wrong. Try again in a moment.' };
}

function supportsPasskeys(): boolean {
  return typeof window.PublicKeyCredential === 'function';
}

const UNSUPPORTED: PasskeyResult = {
  success: false,
  error: 'This browser can’t use passkeys. Open the page in Safari or Chrome instead.',
};

export async function signInWithPasskey(): Promise<PasskeyResult> {
  if (!supportsPasskeys()) return UNSUPPORTED;
  const { error } = await client.signIn.passkey();
  return toResult(error, 'No passkey was used. Try again when you’re ready.');
}

/** Creates a passkey for the person signed in, or for the owner of the invite that was just opened. */
export async function createPasskey({ fromInvite = false } = {}): Promise<PasskeyResult> {
  if (!supportsPasskeys()) return UNSUPPORTED;
  const { error } = await client.passkey.addPasskey(fromInvite ? { context: 'invite' } : {});
  return toResult(error, 'No passkey was created. Try again when you’re ready.');
}

export async function signOut(): Promise<PasskeyResult> {
  const { error } = await client.signOut();
  return toResult(error, 'Something went wrong. Try again in a moment.');
}

/** Loads a page from scratch, so nothing from the previous person stays in memory. */
export function openPage(address: string): void {
  window.location.assign(address);
}
