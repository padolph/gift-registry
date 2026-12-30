'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Loads the page's data again when someone comes back to it, such as after opening a
 * store link. Otherwise a gift that was bought in the meantime would still look available.
 */
export function RefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [router]);
  return null;
}
