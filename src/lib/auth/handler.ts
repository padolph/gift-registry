import type { Auth } from './createAuth';

/** Everything else that Better Auth offers, such as email sign-up, stays closed. */
const OPEN_PATHS = new Set([
  '/api/auth/passkey/generate-register-options',
  '/api/auth/passkey/verify-registration',
  '/api/auth/passkey/generate-authenticate-options',
  '/api/auth/passkey/verify-authentication',
  '/api/auth/sign-out',
]);

export async function handleAuthRequest(auth: Auth, request: Request): Promise<Response> {
  if (!OPEN_PATHS.has(new URL(request.url).pathname)) return new Response(null, { status: 404 });
  return auth.handler(request);
}
