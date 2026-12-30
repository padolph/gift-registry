'use client';

import { useState } from 'react';
import { signInWithPasskey } from '@/lib/passkeyClient';

interface Failure {
  success: false;
  error: string;
  field?: string;
  code?: string;
}

type Result = { success: true } | Failure;

interface ChangeOptions<R extends Result> {
  change: () => Promise<R>;
  onSuccess: (result: Extract<R, { success: true }>) => void;
  /**
   * Browsers want a fresh tap before they open a passkey prompt, so a change that
   * opens one can't run by itself after the person confirms.
   */
  repeatAfterConfirming?: boolean;
}

export const UNEXPECTED: Failure = { success: false, error: 'Something went wrong. Try again in a moment.' };

/**
 * Runs a change on the server and tracks its progress. If the server wants a recent
 * sign-in first, `confirm` asks for the passkey and then carries on with the change.
 */
export function useProtectedChange() {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [waiting, setWaiting] = useState<(() => Promise<void>) | null>(null);

  async function run<R extends Result>(options: ChangeOptions<R>): Promise<void> {
    const { change, onSuccess, repeatAfterConfirming = true } = options;
    setBusy(true);
    setFailure(null);
    setWaiting(null);
    const result: Result = await change().catch(() => UNEXPECTED);
    setBusy(false);
    if (result.success) {
      onSuccess(result as Extract<R, { success: true }>);
      return;
    }
    setFailure(result);
    if (result.code === 'SIGN_IN_AGAIN') {
      const next = repeatAfterConfirming ? () => run(options) : async () => {};
      setWaiting(() => next);
    }
  }

  async function confirm(): Promise<void> {
    const next = waiting;
    setBusy(true);
    setFailure(null);
    const result = await signInWithPasskey();
    setBusy(false);
    if (!result.success) {
      setFailure(result);
      return;
    }
    setWaiting(null);
    await next?.();
  }

  return { busy, failure, mustConfirm: waiting !== null, run, confirm };
}

export type ProtectedChange = ReturnType<typeof useProtectedChange>;
