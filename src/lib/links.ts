export interface SafeLink {
  href: string;
  /** A short name to show, such as "store.example". */
  host: string;
}

/** Accepts only ordinary web addresses. Anything else could run code or hide where it goes. */
export function safeLink(value: string | null): SafeLink | null {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  return { href: value, host: url.host.replace(/^www\./, '') };
}
