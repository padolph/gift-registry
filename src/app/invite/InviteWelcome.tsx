'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';
import { ErrorNote } from '@/components/ErrorNote';
import { Icon } from '@/components/Icon';
import { WelcomeCard } from '@/components/WelcomeCard';
import { createPasskey, openPage } from '@/lib/passkeyClient';
import { openInviteLink } from './actions';

type Link = { state: 'checking' } | { state: 'ready'; name: string } | { state: 'invalid' } | { state: 'too-many' };

export function InviteWelcome() {
  const [link, setLink] = useState<Link>({ state: 'checking' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const opened = useRef(false);

  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    const token = window.location.hash.slice(1) || undefined;
    openInviteLink(token).then(
      (result) => {
        if (!result.success && result.tooMany) return setLink({ state: 'too-many' });
        // Keep the link out of the browser's history.
        window.history.replaceState(null, '', '/invite');
        setLink(result.success ? { state: 'ready', name: result.name } : { state: 'invalid' });
      },
      () => setLink({ state: 'invalid' }),
    );
  }, []);

  async function join() {
    setBusy(true);
    setError(null);
    const result = await createPasskey({ fromInvite: true });
    if (result.success) return openPage('/account');
    if (result.code === 'INVITE_NOT_VALID') setLink({ state: 'invalid' });
    setError(result.error);
    setBusy(false);
  }

  if (link.state === 'checking') {
    return (
      <WelcomeCard title="Gift Registry">
        <p role="status" className="text-muted mt-2 text-lg">
          Checking your link…
        </p>
      </WelcomeCard>
    );
  }
  if (link.state === 'too-many') {
    return (
      <WelcomeCard title="One moment">
        <p className="text-muted mt-2 text-lg">Too many tries. Wait a minute, then reload this page.</p>
      </WelcomeCard>
    );
  }
  if (link.state === 'invalid') {
    return (
      <WelcomeCard title="This link doesn’t work">
        <p className="text-muted mt-2 text-lg">
          Links work once and expire after three days. Ask your family’s admin for a new one.
        </p>
        <a href="/sign-in" className={`${buttonStyles.secondary} mt-6 w-full`}>
          Already set up? Sign in
        </a>
      </WelcomeCard>
    );
  }
  return (
    <WelcomeCard title={`Hi, ${link.name}`}>
      <p className="text-muted mt-2 text-lg">
        Create a passkey to join. From then on, you sign in with your face, your fingerprint or your device’s PIN. There’s
        no password to remember.
      </p>
      <div className="mt-6 grid gap-3">
        <button type="button" onClick={join} disabled={busy} className={buttonStyles.primary}>
          <Icon name="key" /> {busy ? 'Waiting for your device…' : 'Create my passkey'}
        </button>
        <ErrorNote>{error}</ErrorNote>
      </div>
      <p className="text-muted mt-4">Not {link.name}? Don’t continue. Tell whoever sent you the link.</p>
    </WelcomeCard>
  );
}
