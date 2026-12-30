'use client';

import { useEffect, useRef, useState } from 'react';
import { buttonStyles } from '@/components/buttonStyles';

interface InviteLinkCardProps {
  name: string;
  link: string;
}

/** Shows a new link once. It can't be shown again, because only its hash is stored. */
export function InviteLinkCard({ name, link }: InviteLinkCardProps) {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The form that was just used is gone, so move keyboard and screen reader users here.
  useEffect(() => headingRef.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return (
    <section className="bg-surface grid gap-3 rounded-2xl p-5">
      <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none">
        Send this link to {name}
      </h2>
      <p>
        Send it privately, such as in a text message. Whoever opens it first can join as {name}. It works once and
        expires in three days.
      </p>
      <input
        readOnly
        value={link}
        aria-label={`Link for ${name}`}
        onFocus={(event) => event.target.select()}
        className="bg-background min-h-11 w-full rounded-xl border border-muted/60 px-3.5 text-base"
      />
      <button type="button" onClick={copy} className={`${buttonStyles.primary} justify-self-start`}>
        Copy link
      </button>
      <p role="status" className="empty:hidden">
        {copied === 'yes' && 'Copied. You won’t be able to see this link again after you leave.'}
        {copied === 'failed' && 'Your browser didn’t allow copying. Select the link and copy it yourself.'}
      </p>
    </section>
  );
}
