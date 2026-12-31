'use client';

import { useState } from 'react';

/** Copies text, and says whether the browser allowed it. */
export function useCopy() {
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);

  async function copy(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  }

  return { copied, copy, clear: () => setCopied(null) };
}
