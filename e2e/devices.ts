import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Page } from '@playwright/test';

/** Runs the real command, inside the container when the app runs there. */
export function createAdminLink(name: string): string {
  const output = process.env.BASE_URL
    ? execFileSync('docker', ['compose', 'exec', '-T', 'app', 'node', 'admin-link.mjs', name], { encoding: 'utf8' })
    : execFileSync(process.execPath, ['.next/standalone/admin-link.mjs', name], {
        encoding: 'utf8',
        env: { ...process.env, DATABASE_PATH: path.resolve('test-results/e2e.db'), SITE_URL: 'http://localhost:3100' },
      });
  const link = /https?:\S+/.exec(output)?.[0];
  if (!link) throw new Error('The command printed no link');
  return link;
}

/** Gives the browser a pretend device with Face ID. */
export async function addDevice(page: Page) {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('WebAuthn.enable');
  const { authenticatorId } = await devtools.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  return { putAway: () => devtools.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId }) };
}
