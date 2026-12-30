import { getAuthenticatorName, passkey } from '@better-auth/passkey';
import { prismaAdapter } from '@better-auth/prisma-adapter';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import type { Database } from '@/lib/database/database';
import { recordAudit } from './audit';
import { describeDevice } from './device';
import { claimInvite, findInvite } from './invites';

/** Holds the token from an invite link while its owner creates a passkey. */
export const INVITE_COOKIE = 'gift-registry-invite';

/** Sensitive changes need a sign-in at most this old. */
const RECENT_SIGN_IN_MS = 15 * 60 * 1000;
const SESSION_SECONDS = 30 * 24 * 60 * 60;

interface AuthSettings {
  /** The full address people use, such as https://gifts.example.com. */
  siteUrl: string;
  secret: string;
}

export function isRecentSignIn(session: { createdAt: Date }): boolean {
  return Date.now() - session.createdAt.getTime() < RECENT_SIGN_IN_MS;
}

export function createAuth(db: Database, { siteUrl, secret }: AuthSettings) {
  const inviteNotValid = () =>
    new APIError('BAD_REQUEST', { code: 'INVITE_NOT_VALID', message: 'This link has expired or was already used.' });

  return betterAuth({
    appName: 'Gift Registry',
    baseURL: siteUrl,
    secret,
    telemetry: { enabled: false },
    database: prismaAdapter(db, { provider: 'sqlite' }),
    session: {
      expiresIn: SESSION_SECONDS,
      // A session lasts 30 days from the sign-in and is never extended.
      disableSessionRefresh: true,
      cookieCache: { enabled: false },
    },
    rateLimit: { enabled: true, window: 60, max: 60, storage: 'memory' },
    advanced: {
      useSecureCookies: siteUrl.startsWith('https:'),
      // Set explicitly, because Better Auth skips this check when it detects a test.
      disableOriginCheck: false,
    },
    plugins: [
      passkey({
        rpID: new URL(siteUrl).hostname,
        rpName: 'Gift Registry',
        origin: siteUrl,
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        registration: {
          // Someone with an invite has no session yet. resolveUser checks their link.
          requireSession: false,
          resolveUser: async ({ ctx, context }) => {
            const invite = context === 'invite' ? await findInvite(db, ctx.getCookie(INVITE_COOKIE)) : null;
            if (!invite) throw inviteNotValid();
            return { id: invite.user.id, name: invite.user.name, displayName: invite.user.name };
          },
          afterVerification: async ({ ctx, context, user, verification }) => {
            if (context === 'invite') {
              if (!(await claimInvite(db, ctx.getCookie(INVITE_COOKIE), user.id))) throw inviteNotValid();
              ctx.setCookie(INVITE_COOKIE, '', { path: '/', maxAge: 0 });
            }
            await recordAudit(db, { action: context === 'invite' ? 'INVITE_USED' : 'PASSKEY_ADDED', actorId: user.id, subjectId: user.id });
            return {
              userId: user.id,
              name:
                getAuthenticatorName(verification.registrationInfo?.aaguid) ??
                describeDevice(ctx.headers?.get('user-agent')),
            };
          },
        },
      }),
    ],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === '/passkey/generate-register-options') {
          const current = await getSessionFromCtx(ctx);
          if (current && ctx.query?.context === 'invite') {
            throw new APIError('CONFLICT', { code: 'ALREADY_SIGNED_IN', message: 'Sign out before using this link.' });
          }
          if (current && !isRecentSignIn(current.session)) {
            throw new APIError('FORBIDDEN', { code: 'SIGN_IN_AGAIN', message: 'Confirm it’s you, then try again.' });
          }
          return { context: { query: { ...ctx.query, name: '' } } };
        }
        if (ctx.path === '/passkey/verify-registration') {
          // The server picks the passkey's name, and an invite always signs its owner in.
          const createSession = !(await getSessionFromCtx(ctx));
          return { context: { body: { ...ctx.body, name: '', createSession } } };
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        const { returned } = ctx.context;
        if (!returned || returned instanceof Error) return;
        if (ctx.path === '/passkey/generate-register-options') {
          // For someone signed in, the plugin would show an internal ID on their device.
          const current = await getSessionFromCtx(ctx);
          if (!current) return;
          const options = returned as { user: object };
          const { name } = current.user;
          return ctx.json({ ...options, user: { ...options.user, name, displayName: name } });
        }
        if (ctx.path === '/passkey/verify-registration' || ctx.path === '/passkey/verify-authentication') {
          // The plugin's reply includes the session token, which scripts must never see.
          return ctx.json({ success: true });
        }
      }),
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await db.user.findFirst({ where: { id: session.userId, active: true }, select: { id: true } });
            if (!user) throw new APIError('FORBIDDEN', { code: 'NOT_ACTIVE', message: 'This account is turned off.' });
          },
          after: async (session, ctx) => {
            await recordAudit(db, { action: 'SIGNED_IN', actorId: session.userId, subjectId: session.userId });
            if (!ctx) return;
            // Signing in again replaces this browser's old session.
            const { name } = ctx.context.authCookies.sessionToken;
            const previous = await ctx.getSignedCookie(name, ctx.context.secret);
            if (previous) await db.session.deleteMany({ where: { token: previous } });
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
