import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadSecret, readSiteUrl } from '../settings';

describe('loadSecret', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'secret-'));
  });
  afterEach(() => rmSync(dir, { recursive: true }));

  it('creates a strong secret once, readable only by the app', () => {
    const secret = loadSecret(dir);
    expect(Buffer.from(secret, 'base64url')).toHaveLength(32);
    expect(loadSecret(dir)).toBe(secret);
    expect(statSync(path.join(dir, 'auth-secret')).mode & 0o777).toBe(0o600);
  });
});

describe('readSiteUrl', () => {
  it('accepts an https address, or http on this computer', () => {
    expect(readSiteUrl({ SITE_URL: 'https://gifts.example.com/' })).toBe('https://gifts.example.com');
    expect(readSiteUrl({ SITE_URL: 'http://localhost:3100' })).toBe('http://localhost:3100');
    expect(readSiteUrl({ NODE_ENV: 'development' })).toBe('http://localhost:3000');
  });

  it.each([[undefined], [''], ['gifts.example.com'], ['http://gifts.example.com'], ['https://gifts.example.com/path']])(
    'refuses %s on a real site',
    (SITE_URL) => {
      expect(() => readSiteUrl({ NODE_ENV: 'production', SITE_URL })).toThrow('SITE_URL');
    },
  );
});
