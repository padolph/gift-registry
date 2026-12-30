import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Reads the key that signs cookies, creating it on the first start. */
export function loadSecret(directory: string): string {
  const file = path.join(directory, 'auth-secret');
  try {
    writeFileSync(file, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  return readFileSync(file, 'utf8');
}

/** The address people use. Passkeys only work on the address where they were made. */
export function readSiteUrl(env: { NODE_ENV?: string; SITE_URL?: string }): string {
  const value = env.SITE_URL ?? (env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  const url = URL.canParse(value) ? new URL(value) : null;
  const secure = url?.protocol === 'https:' || (url?.protocol === 'http:' && url.hostname === 'localhost');
  if (!url || !secure || url.href !== `${url.origin}/`) {
    throw new Error('Set SITE_URL to the full address of the site, for example https://gifts.example.com');
  }
  return url.origin;
}
