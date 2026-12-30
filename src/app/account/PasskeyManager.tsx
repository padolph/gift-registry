'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { createPasskey, signInWithPasskey, type PasskeyResult } from '@/lib/passkeyClient';
import { removePasskeyAction } from './actions';

export interface PasskeyRow {
  id: string;
  name: string;
  /** Already formatted, such as "Added December 29, 2026". */
  detail: string;
}

interface PasskeyManagerProps {
  passkeys: PasskeyRow[];
}

export function PasskeyManager({ passkeys }: PasskeyManagerProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mustConfirm, setMustConfirm] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  async function run(change: () => Promise<PasskeyResult>) {
    setBusy(true);
    setError(null);
    const result = await change();
    setBusy(false);
    if (!result.success) {
      setMustConfirm(result.code === 'SIGN_IN_AGAIN');
      setError(result.error);
      return;
    }
    setMustConfirm(false);
    setRemoving(null);
    router.refresh();
  }

  return (
    <div>
      <ul className="divide-line divide-y">
        {passkeys.map(({ id, name, detail }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <Icon name="key" className="text-accent size-6" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{name}</p>
              <p className="text-muted text-sm">{detail}</p>
            </div>
            {passkeys.length > 1 && removing !== id && (
              <button
                type="button"
                onClick={() => setRemoving(id)}
                disabled={busy}
                className={buttonStyles.danger}
                aria-label={`Remove ${name}, ${detail}`}
              >
                Remove
              </button>
            )}
            {removing === id && (
              <div className="basis-full">
                <p>This passkey will stop working, and your other devices will be signed out.</p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => run(() => removePasskeyAction(id))}
                    disabled={busy}
                    className={buttonStyles.danger}
                  >
                    Remove passkey
                  </button>
                  <button type="button" onClick={() => setRemoving(null)} disabled={busy} className={buttonStyles.quiet}>
                    Keep it
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid justify-items-start gap-3">
        <ErrorNote>{error}</ErrorNote>
        {mustConfirm ? (
          <button type="button" onClick={() => run(signInWithPasskey)} disabled={busy} className={buttonStyles.primary}>
            Confirm it’s you
          </button>
        ) : (
          <button type="button" onClick={() => run(() => createPasskey())} disabled={busy} className={buttonStyles.primary}>
            <Icon name="plus" /> Add a passkey
          </button>
        )}
      </div>
    </div>
  );
}
