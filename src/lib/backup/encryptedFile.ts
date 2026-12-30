import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { z } from 'zod';
import { BackupError } from './backupError';

/**
 * A backup file is one line of JSON that says how it was made, then the compressed
 * database encrypted with AES-256-GCM. The key comes from the passphrase through
 * PBKDF2-SHA-256. The JSON line is authenticated too, so nothing in the file can be
 * changed. All of it uses the WebCrypto API that is built into Node.
 */

const FORMAT = 'gift-registry-backup';
/** Not in the file, so nobody can lower it or make the server work for hours. Changing it needs a new version. */
const ITERATIONS = 2_000_000;
const MAX_HEADER_BYTES = 1000;
const MAX_CONTENT_BYTES = 100 * 1024 * 1024;

const headerSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  madeAt: z.iso.datetime(),
  salt: z.base64().length(24),
  iv: z.base64().length(16),
});

const compress = promisify(gzip);
const decompress = promisify<Buffer, { maxOutputLength: number }, Buffer>(gunzip);

/** Slow on purpose, to make guessing expensive. */
async function deriveKey(passphrase: string, salt: Uint8Array<ArrayBuffer>, usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  // Different keyboards can produce different bytes for the same accented letter.
  const typed = new TextEncoder().encode(passphrase.normalize('NFKC'));
  const secret = await crypto.subtle.importKey('raw', typed, 'PBKDF2', false, ['deriveKey']);
  const settings = { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS };
  return crypto.subtle.deriveKey(settings, secret, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

export async function encryptBackup(contents: Buffer, passphrase: string, madeAt = new Date()): Promise<Buffer> {
  const salt = crypto.getRandomValues(Buffer.alloc(16));
  const iv = crypto.getRandomValues(Buffer.alloc(12));
  const header = Buffer.from(
    `${JSON.stringify({
      format: FORMAT,
      version: 1,
      madeAt: madeAt.toISOString(),
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
    })}\n`,
  );
  const key = await deriveKey(passphrase, salt, 'encrypt');
  const compressed = Uint8Array.from(await compress(contents));
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, compressed);
  return Buffer.concat([header, Buffer.from(encrypted)]);
}

function readHeader(file: Buffer) {
  const end = file.subarray(0, MAX_HEADER_BYTES).indexOf('\n') + 1;
  const header = file.subarray(0, end);
  let json: unknown = null;
  try {
    json = JSON.parse(header.toString('utf8'));
  } catch {
    // Handled below, along with JSON that isn't ours.
  }
  const newer = z.object({ format: z.literal(FORMAT), version: z.int().min(2) }).safeParse(json);
  if (newer.success) throw new BackupError('This backup came from a newer version of the app. Update the app first.');
  const parsed = headerSchema.safeParse(json);
  if (!parsed.success) throw new BackupError('This isn’t a gift registry backup.');
  return { header, ...parsed.data };
}

export async function decryptBackup(file: Buffer, passphrase: string): Promise<{ contents: Buffer; madeAt: Date }> {
  const { header, madeAt, salt, iv } = readHeader(file);
  const key = await deriveKey(passphrase, Buffer.from(salt, 'base64'), 'decrypt');
  try {
    const settings = { name: 'AES-GCM', iv: Buffer.from(iv, 'base64'), additionalData: Uint8Array.from(header) };
    const compressed = await crypto.subtle.decrypt(settings, key, Uint8Array.from(file.subarray(header.length)));
    const contents = await decompress(Buffer.from(compressed), { maxOutputLength: MAX_CONTENT_BYTES });
    return { contents, madeAt: new Date(madeAt) };
  } catch {
    throw new BackupError('That passphrase is wrong, or the file is damaged.');
  }
}
