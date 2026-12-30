'use client';

import { useState } from 'react';
import { openPage, signInWithPasskey } from '@/lib/passkeyClient';
import { buttonStyles } from './buttonStyles';
import { ErrorNote } from './ErrorNote';
import { Icon } from './Icon';

export function SignInButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signIn() {
    setBusy(true);
    setError(null);
    const result = await signInWithPasskey();
    if (result.success) return openPage('/');
    setError(result.error);
    setBusy(false);
  }

  return (
    <div className="mt-6 grid gap-3">
      <button type="button" onClick={signIn} disabled={busy} className={buttonStyles.primary}>
        <Icon name="key" /> {busy ? 'Waiting for your passkey…' : 'Sign in with a passkey'}
      </button>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
