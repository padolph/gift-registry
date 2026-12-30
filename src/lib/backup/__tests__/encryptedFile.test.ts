import { randomBytes } from 'node:crypto';
import { gunzipSync, gzipSync } from 'node:zlib';
import { decryptBackup, encryptBackup } from '../encryptedFile';

const passphrase = 'correct horse battery';
const contents = Buffer.from('SQLite format 3 – Nora’s list');
const wrong = 'That passphrase is wrong, or the file is damaged.';

it('gives back exactly what went in, and when it was made', async () => {
  const madeAt = new Date('2027-12-01T10:00:00Z');
  const file = await encryptBackup(contents, passphrase, madeAt);
  expect(await decryptBackup(file, passphrase)).toEqual({ contents, madeAt });
});

it('can be opened with nothing but WebCrypto, as described in the file format', async () => {
  const file = await encryptBackup(contents, passphrase);
  const bodyStart = file.indexOf('\n') + 1;
  const header = JSON.parse(file.subarray(0, bodyStart).toString()) as { salt: string; iv: string };
  const { subtle } = globalThis.crypto;
  const secret = await subtle.importKey('raw', Buffer.from(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Buffer.from(header.salt, 'base64'), iterations: 2_000_000 },
    secret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const opened = await subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(header.iv, 'base64'), additionalData: Uint8Array.from(file.subarray(0, bodyStart)) },
    key,
    Uint8Array.from(file.subarray(bodyStart)),
  );
  expect(gunzipSync(Buffer.from(opened))).toEqual(contents);
});

it('reveals nothing readable, and never repeats itself', async () => {
  const file = await encryptBackup(contents, passphrase);
  expect(file.toString('latin1')).not.toMatch(/SQLite|Nora|correct horse/);
  const other = await encryptBackup(contents, passphrase);
  expect(other.subarray(-20)).not.toEqual(file.subarray(-20));
  // Using the same salt or IV twice would weaken every file.
  const random = (from: Buffer) => /"salt":"(.+?)","iv":"(.+?)"/.exec(from.toString('latin1'))?.slice(1) ?? [];
  expect(new Set([...random(file), ...random(other)]).size).toBe(4);
});

it('treats the same characters typed on different devices as the same passphrase', async () => {
  const file = await encryptBackup(contents, 'caf\u00e9 caf\u00e9 caf\u00e9');
  expect((await decryptBackup(file, 'cafe\u0301 cafe\u0301 cafe\u0301')).contents).toEqual(contents);
});

it('refuses a wrong passphrase', async () => {
  await expect(decryptBackup(await encryptBackup(contents, passphrase), 'correct horse batterz')).rejects.toThrow(wrong);
});

it('refuses a file that was changed anywhere', async () => {
  const file = await encryptBackup(contents, passphrase);
  const headerEnd = file.indexOf('\n');
  for (const position of [headerEnd + 1, file.length - 1]) {
    const changed = Buffer.from(file);
    changed.writeUInt8(changed.readUInt8(position) ^ 1, position);
    await expect(decryptBackup(changed, passphrase)).rejects.toThrow(wrong);
  }
  const redated = Buffer.from(file.toString('latin1').replace(/"madeAt":"\d{4}/, '"madeAt":"1999'), 'latin1');
  await expect(decryptBackup(redated, passphrase)).rejects.toThrow(wrong);
  await expect(decryptBackup(file.subarray(0, -5), passphrase)).rejects.toThrow(wrong);
});

it.each([
  Buffer.alloc(0),
  randomBytes(500),
  Buffer.from('{}\n'),
  Buffer.from('{"format":"gift-registry-backup","version":1}\n123'),
  gzipSync('hello'),
])('refuses something that isn’t a backup %#', async (file) => {
  await expect(decryptBackup(file, passphrase)).rejects.toThrow('This isn’t a gift registry backup.');
});

it('explains a file from a newer version', async () => {
  const file = (await encryptBackup(contents, passphrase)).toString('latin1').replace('"version":1', '"version":2');
  await expect(decryptBackup(Buffer.from(file, 'latin1'), passphrase)).rejects.toThrow('newer version');
});
