import path from 'node:path';
import type { BrowserContext } from '@playwright/test';

/** What family.setup.ts leaves behind for the other tests. */
export interface Family {
  /** The address of every screen that Alex, an admin, can open. */
  screens: string[];
  /** Alex's session, so browsers without a pretend passkey device can be signed in too. */
  session: Awaited<ReturnType<BrowserContext['storageState']>>;
}

export const FAMILY_FILE = path.resolve('test-results/family.json');
