import path from 'node:path';
import { cookies, headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { getDatabase, getDatabasePath } from '@/lib/database/database';
import * as account from './account';
import type { Viewer } from './account';
import { removeExpired } from './cleanup';
import { createAuth, INVITE_COOKIE, isRecentSignIn, type Auth } from './createAuth';
import { handleAuthRequest } from './handler';
import { findInvite } from './invites';
import { loadSecret, readSiteUrl } from './settings';

export type { AccountResult, PasskeySummary, Viewer } from './account';

const shared = globalThis as typeof globalThis & { registryAuth?: Auth };

/** Fails if the site's address isn't set up, so call it once at startup. */
export function getAuth(): Auth {
  shared.registryAuth ??= createAuth(getDatabase(), {
    siteUrl: readSiteUrl(process.env),
    secret: loadSecret(path.dirname(getDatabasePath())),
  });
  return shared.registryAuth;
}

export function handleAuth(request: Request): Promise<Response> {
  return handleAuthRequest(getAuth(), request);
}

/** The signed-in person, or null. Looked up fresh for every request. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const current = await getAuth().api.getSession({ headers: await headers() });
  if (!current) return null;
  const user = await getDatabase().user.findFirst({
    where: { id: current.user.id, active: true },
    select: { id: true, name: true, role: true },
  });
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    isAdmin: user.role === 'ADMIN',
    sessionId: current.session.id,
    signedInRecently: isRecentSignIn(current.session),
  };
});

/** Call this first in every page and action that needs someone signed in. */
export async function requireViewer(): Promise<Viewer> {
  return (await getViewer()) ?? redirect('/sign-in');
}

/** Call this first in every admin page and action. Everyone else sees "not found". */
export async function requireAdminViewer(): Promise<Viewer> {
  const viewer = await requireViewer();
  if (!viewer.isAdmin) notFound();
  return viewer;
}

/** The address of this site, for telling its own requests from another site's. */
export function siteOrigin(): string {
  return readSiteUrl(process.env);
}

/** The private link that holds an invite token. */
export function inviteLink(token: string): string {
  return `${readSiteUrl(process.env)}/invite#${token}`;
}

/**
 * Checks an invite link and remembers it in a cookie that scripts can't read, so
 * the link never has to appear in an address. Without a token, it checks the
 * link that was opened last. Returns the invited person's name, or null.
 */
export async function openInvite(token?: string): Promise<string | null> {
  const jar = await cookies();
  const invite = await findInvite(getDatabase(), token ?? jar.get(INVITE_COOKIE)?.value);
  if (!invite) return null;
  if (token) {
    jar.set(INVITE_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: readSiteUrl(process.env).startsWith('https:'),
      path: '/',
      maxAge: 60 * 60,
    });
  }
  return invite.user.name;
}

export const removeExpiredSignIns = () => removeExpired(getDatabase());
export const listPasskeys = (viewer: Viewer) => account.listPasskeys(getDatabase(), viewer);
export const removePasskey = (viewer: Viewer, id: string) => account.removePasskey(getDatabase(), viewer, id);
export const signOutOtherDevices = (viewer: Viewer) => account.signOutOtherDevices(getDatabase(), viewer);
