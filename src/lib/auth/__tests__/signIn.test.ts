import { randomBytes } from 'node:crypto';
import { createFamily, openTestDatabase, type TestDatabase } from '@/lib/testing/family';
import { SoftwarePasskey } from '@/lib/testing/softwarePasskey';
import { createAuth, INVITE_COOKIE } from '../createAuth';
import { handleAuthRequest } from '../handler';
import { hashToken } from '../invites';

const origin = 'https://gifts.example.com';
const site = { origin, rpId: 'gifts.example.com' };

let test: TestDatabase;
let auth: ReturnType<typeof createAuth>;
beforeEach(async () => {
  test = openTestDatabase();
  await createFamily(test.db);
  auth = createAuth(test.db, { siteUrl: origin, secret: randomBytes(32).toString('hex') });
});
afterEach(async () => {
  jest.useRealTimers();
  await test.close();
});

/** A browser: it keeps cookies between requests. */
class Browser {
  readonly cookies = new Map<string, string>();

  async send(path: string, body?: object, headers: Record<string, string> = {}) {
    const response = await handleAuthRequest(
      auth,
      new Request(`${origin}/api/auth${path}`, {
        method: body ? 'POST' : 'GET',
        body: body && JSON.stringify(body),
        headers: {
          origin,
          'content-type': 'application/json',
          'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)',
          'x-forwarded-for': '203.0.113.9',
          cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
          ...headers,
        },
      }),
    );
    for (const cookie of response.headers.getSetCookie()) {
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(cookie) ?? [];
      if (/max-age=0/i.test(cookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    return { status: response.status, text, body: text ? JSON.parse(text) : null, cookies: response.headers.getSetCookie() };
  }

  async register(passkey: SoftwarePasskey, { query = '?context=invite', verified = true, body = {} } = {}) {
    const options = await this.send(`/passkey/generate-register-options${query}`);
    if (options.status !== 200) return { ...options, options: options.body };
    const response = passkey.register(options.body.challenge, { verified });
    return { ...(await this.send('/passkey/verify-registration', { response, ...body })), options: options.body };
  }

  async signIn(passkey: SoftwarePasskey, answer = {}) {
    const options = await this.send('/passkey/generate-authenticate-options');
    return this.send('/passkey/verify-authentication', { response: passkey.signIn(options.body.challenge, answer) });
  }

  async who() {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ');
    return (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.id ?? null;
  }
}

async function invite(userId: string, expiresInMs = 60_000) {
  const token = randomBytes(32).toString('base64url');
  await test.db.invite.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + expiresInMs) },
  });
  return token;
}

/** A browser that has opened an invite link. */
async function invitedBrowser(userId: string, expiresInMs?: number) {
  const browser = new Browser();
  browser.cookies.set(INVITE_COOKIE, await invite(userId, expiresInMs));
  return browser;
}

async function enroll(userId: string) {
  const browser = await invitedBrowser(userId);
  const passkey = new SoftwarePasskey(site);
  expect(await browser.register(passkey)).toMatchObject({ status: 200 });
  return { browser, passkey };
}

const later = (ms: number) => jest.useFakeTimers({ now: Date.now() + ms, advanceTimers: true });

describe('joining with an invite', () => {
  it('creates a passkey, signs the person in and shows their name on the passkey', async () => {
    const browser = await invitedBrowser('user-nora');
    const result = await browser.register(new SoftwarePasskey(site));
    expect(result.status).toBe(200);
    expect(result.options.user).toMatchObject({ name: 'Nora', displayName: 'Nora' });
    expect(result.options.authenticatorSelection).toMatchObject({
      userVerification: 'required',
      residentKey: 'required',
    });
    expect(await browser.who()).toBe('user-nora');
    expect(await test.db.passkey.findMany({ select: { userId: true, name: true } })).toEqual([
      { userId: 'user-nora', name: 'iPhone' },
    ]);
    const actions = await test.db.auditEntry.findMany({ select: { action: true, subjectId: true } });
    expect(actions).toEqual(
      expect.arrayContaining([
        { action: 'INVITE_USED', subjectId: 'user-nora' },
        { action: 'SIGNED_IN', subjectId: 'user-nora' },
      ]),
    );
  });

  it('keeps the session token out of the response and away from scripts', async () => {
    const browser = await invitedBrowser('user-nora');
    const result = await browser.register(new SoftwarePasskey(site));
    const { token } = await test.db.session.findFirstOrThrow();
    expect(result.body).toEqual({ success: true });
    expect(result.text).not.toContain(token);
    const cookie = result.cookies.find((value) => value.includes(token));
    expect(cookie).toMatch(/^__Secure-/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  it('works once, even when two devices try at the same moment', async () => {
    const [first, second] = [await invitedBrowser('user-nora'), new Browser()];
    second.cookies.set(INVITE_COOKIE, first.cookies.get(INVITE_COOKIE) ?? '');
    const results = await Promise.all([
      first.register(new SoftwarePasskey(site)),
      second.register(new SoftwarePasskey(site)),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
    expect(await test.db.passkey.count()).toBe(1);
    expect(await test.db.session.count()).toBe(1);
    expect(await first.register(new SoftwarePasskey(site))).not.toMatchObject({ status: 200 });
  });

  it('refuses expired, made-up and missing links, and links for someone who has left', async () => {
    const expired = await invitedBrowser('user-nora', -1000);
    const left = await invitedBrowser('user-theo');
    await test.db.user.update({ where: { id: 'user-theo' }, data: { active: false } });
    const madeUp = new Browser();
    madeUp.cookies.set(INVITE_COOKIE, 'made-up');
    for (const browser of [expired, left, madeUp, new Browser()]) {
      expect(await browser.register(new SoftwarePasskey(site))).toMatchObject({
        status: 400,
        body: { code: 'INVITE_NOT_VALID' },
      });
    }
    expect(await new Browser().register(new SoftwarePasskey(site), { query: '' })).toMatchObject({ status: 400 });
    expect(await test.db.passkey.count()).toBe(0);
  });

  it('refuses a link that was replaced while the person was creating their passkey', async () => {
    const browser = await invitedBrowser('user-nora');
    const options = await browser.send('/passkey/generate-register-options?context=invite');
    await test.db.invite.deleteMany();
    const response = new SoftwarePasskey(site).register(options.body.challenge);
    expect(await browser.send('/passkey/verify-registration', { response })).toMatchObject({ status: 400 });
    expect(await test.db.passkey.count()).toBe(0);
  });

  it('cannot swap in a different person’s link halfway through', async () => {
    const browser = await invitedBrowser('user-nora');
    const options = await browser.send('/passkey/generate-register-options?context=invite');
    browser.cookies.set(INVITE_COOKIE, await invite('user-dad'));
    const response = new SoftwarePasskey(site).register(options.body.challenge);
    expect(await browser.send('/passkey/verify-registration', { response })).toMatchObject({ status: 400 });
    expect(await test.db.passkey.count()).toBe(0);
  });

  it('refuses to use a link while someone else is signed in', async () => {
    const { browser } = await enroll('user-nora');
    browser.cookies.set(INVITE_COOKIE, await invite('user-theo'));
    expect(await browser.register(new SoftwarePasskey(site))).toMatchObject({
      status: 409,
      body: { code: 'ALREADY_SIGNED_IN' },
    });
  });

  it('ignores names and options that a browser makes up', async () => {
    const browser = await invitedBrowser('user-nora');
    const result = await browser.register(new SoftwarePasskey(site), {
      query: '?context=invite&name=Dad',
      body: { name: 'Dad', createSession: false },
    });
    expect(result.options.user.name).toBe('Nora');
    expect((await test.db.passkey.findFirstOrThrow()).name).toBe('iPhone');
    expect(await browser.who()).toBe('user-nora');
  });

  it('needs Face ID, a fingerprint or a PIN, not just the device', async () => {
    const browser = await invitedBrowser('user-nora');
    expect(await browser.register(new SoftwarePasskey(site), { verified: false })).toMatchObject({ status: 400 });
    expect(await test.db.passkey.count()).toBe(0);
  });
});

describe('signing in', () => {
  it('works with a passkey alone, without saying who it is first', async () => {
    const { passkey } = await enroll('user-nora');
    const browser = new Browser();
    expect(await browser.signIn(passkey)).toMatchObject({ status: 200, body: { success: true } });
    expect(await browser.who()).toBe('user-nora');
  });

  it('refuses unknown passkeys, other sites, and devices that skip Face ID or a PIN', async () => {
    const { passkey } = await enroll('user-nora');
    const attempts = [
      new Browser().signIn(new SoftwarePasskey(site)),
      new Browser().signIn(passkey, { origin: 'https://gifts.example.net' }),
      new Browser().signIn(passkey, { verified: false }),
    ];
    for (const { status } of await Promise.all(attempts)) expect(status).toBeGreaterThanOrEqual(400);
    expect(await test.db.session.count()).toBe(1);
  });

  it('refuses a replayed answer', async () => {
    const { passkey } = await enroll('user-nora');
    const browser = new Browser();
    const options = await browser.send('/passkey/generate-authenticate-options');
    const cookies = new Map(browser.cookies);
    const response = passkey.signIn(options.body.challenge);
    expect(await browser.send('/passkey/verify-authentication', { response })).toMatchObject({ status: 200 });
    const thief = new Browser();
    cookies.forEach((value, name) => thief.cookies.set(name, value));
    expect(await thief.send('/passkey/verify-authentication', { response })).toMatchObject({ status: 400 });
  });

  it('refuses someone who has left', async () => {
    const { passkey } = await enroll('user-nora');
    await test.db.user.update({ where: { id: 'user-nora' }, data: { active: false } });
    const browser = new Browser();
    expect((await browser.signIn(passkey)).status).toBeGreaterThanOrEqual(400);
    expect(await browser.who()).toBeNull();
  });

  it('replaces the old session when someone confirms it is them', async () => {
    const { browser, passkey } = await enroll('user-nora');
    const before = await test.db.session.findFirstOrThrow();
    expect(await browser.signIn(passkey)).toMatchObject({ status: 200 });
    const sessions = await test.db.session.findMany();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.token).not.toBe(before.token);
  });

  it('ends after 30 days, however often the app is used', async () => {
    const { browser } = await enroll('user-nora');
    const day = 24 * 60 * 60 * 1000;
    later(29 * day);
    expect(await browser.who()).toBe('user-nora');
    later(2 * day);
    expect(await browser.who()).toBeNull();
  });

  it('signs out for real', async () => {
    const { browser } = await enroll('user-nora');
    const stolen = new Browser();
    browser.cookies.forEach((value, name) => stolen.cookies.set(name, value));
    expect(await browser.send('/sign-out', {})).toMatchObject({ status: 200 });
    expect(await stolen.who()).toBeNull();
  });
});

describe('adding another passkey', () => {
  it('works soon after signing in', async () => {
    const { browser } = await enroll('user-nora');
    const result = await browser.register(new SoftwarePasskey(site), { query: '' });
    expect(result).toMatchObject({ status: 200, options: { user: { name: 'Nora', displayName: 'Nora' } } });
    expect(await test.db.passkey.count({ where: { userId: 'user-nora' } })).toBe(2);
    expect(await test.db.auditEntry.count({ where: { action: 'PASSKEY_ADDED' } })).toBe(1);
  });

  it('asks for a fresh sign-in after 15 minutes, so a stolen session is not enough', async () => {
    const { browser } = await enroll('user-nora');
    later(16 * 60 * 1000);
    expect(await browser.register(new SoftwarePasskey(site), { query: '' })).toMatchObject({
      status: 403,
      body: { code: 'SIGN_IN_AGAIN' },
    });
  });
});

describe('the sign-in address', () => {
  it('offers only what the app uses', async () => {
    const { browser } = await enroll('user-nora');
    const paths = Object.values(auth.api).flatMap((endpoint) => ('path' in endpoint && endpoint.path ? [endpoint.path] : []));
    expect(paths).toContain('/sign-up/email');
    const open: string[] = [];
    for (const path of new Set(paths)) {
      const responses = [await browser.send(path), await browser.send(path, {})];
      if (responses.some(({ status }) => status !== 404)) open.push(path);
    }
    expect(open.sort()).toEqual([
      '/passkey/generate-authenticate-options',
      '/passkey/generate-register-options',
      '/passkey/verify-authentication',
      '/passkey/verify-registration',
      '/sign-out',
    ]);
  });

  it('refuses requests that come from another site', async () => {
    const { browser } = await enroll('user-nora');
    const evil = { origin: 'https://evil.example.net' };
    expect(await browser.send('/sign-out', {}, evil)).toMatchObject({ status: 403 });
    expect(await browser.who()).toBe('user-nora');
  });

  it('slows down floods from one address', async () => {
    const browser = new Browser();
    const statuses: number[] = [];
    for (let i = 0; i < 70; i++) statuses.push((await browser.send('/passkey/generate-authenticate-options')).status);
    expect(statuses[0]).toBe(200);
    expect(statuses.at(-1)).toBe(429);
  });
});
