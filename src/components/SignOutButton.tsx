'use client';

import { useState } from 'react';
import { openPage, signOut } from '@/lib/passkeyClient';
import { buttonStyles } from './buttonStyles';
import { ErrorNote } from './ErrorNote';

interface SignOutButtonProps {
  /** Stays on this page afterwards, keeping the rest of its address. */
  reload?: boolean;
}

export function SignOutButton({ reload = false }: SignOutButtonProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function leave() {
    setBusy(true);
    setError(null);
    const result = await signOut();
    if (result.success) return reload ? window.location.reload() : openPage('/sign-in');
    setError(result.error);
    setBusy(false);
  }

  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" onClick={leave} disabled={busy} className={buttonStyles.secondary}>
        Sign out
      </button>
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}
