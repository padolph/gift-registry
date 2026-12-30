'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

export function formatMoment(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone }).format(new Date(iso));
}

/** Shows a moment in the viewer's own time zone, which the server doesn't know. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    never,
    () => formatMoment(iso),
    () => `${formatMoment(iso, 'UTC')} UTC`,
  );
  return <time dateTime={iso}>{text}</time>;
}
