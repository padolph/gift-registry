import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { z } from 'zod';
import { BackupError } from './backupError';

/**
 * A backup file is one line of JSON that says how it was made, then the compressed
 * database encrypted with AES-256-GCM. The key comes from the passphrase through
 * scrypt. The JSON line is authenticated too, so nothing in the file can be changed.
 */

const FORMAT = 'gift-registry-backup';
const TAG_BYTES = 16;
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

/** Slow on purpose, and needs 128 MB of memory, to make guessing expensive. */
function deriveKey(passphrase: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const options = { N: 2 ** 17, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
    // Different keyboards can produce different bytes for the same accented letter.
    scrypt(passphrase.normalize('NFKC'), salt, 32, options, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function encryptBackup(contents: Buffer, passphrase: string, madeAt = new Date()): Promise<Buffer> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const header = Buffer.from(
    `${JSON.stringify({
      format: FORMAT,
      version: 1,
      madeAt: madeAt.toISOString(),
      salt: salt.toString('base64'),
      iv: iv.toString('base64'),
    })}\n`,
  );
  const cipher = createCipheriv('aes-256-gcm', await deriveKey(passphrase, salt), iv, { authTagLength: TAG_BYTES });
  cipher.setAAD(header);
  const encrypted = [cipher.update(await compress(contents)), cipher.final()];
  return Buffer.concat([header, ...encrypted, cipher.getAuthTag()]);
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
  const body = file.subarray(header.length);
  const key = await deriveKey(passphrase, Buffer.from(salt, 'base64'));
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'), { authTagLength: TAG_BYTES });
    decipher.setAAD(header);
    decipher.setAuthTag(body.subarray(-TAG_BYTES));
    const compressed = Buffer.concat([decipher.update(body.subarray(0, -TAG_BYTES)), decipher.final()]);
    const contents = await decompress(compressed, { maxOutputLength: MAX_CONTENT_BYTES });
    return { contents, madeAt: new Date(madeAt) };
  } catch {
    throw new BackupError('That passphrase is wrong, or the file is damaged.');
  }
}
