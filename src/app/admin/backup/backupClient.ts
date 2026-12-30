import type { AdminResult } from '@/lib/admin';
import type { BackupSummary } from '@/lib/backup';

/** A backup to restore: a file on this device, or a copy on the server. */
export type RestoreSource = { kind: 'file'; file: File; passphrase: string } | { kind: 'copy'; name: string };

function post(step: string, fields: Record<string, string | Blob>): Promise<Response> {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.append(name, value);
  return fetch(`/api/backup/${step}`, { method: 'POST', body });
}

function send(step: string, source: RestoreSource): Promise<Response> {
  if (source.kind === 'copy') return post(step, { copy: source.name });
  return post(step, { file: source.file, passphrase: source.passphrase });
}

export async function requestBackup(passphrase: string): Promise<AdminResult<{ file: Blob }>> {
  const response = await post('create', { passphrase });
  const isFile = response.headers.get('Content-Type') === 'application/octet-stream';
  return isFile ? { success: true, file: await response.blob() } : response.json();
}

export async function requestCheck(source: RestoreSource): Promise<AdminResult<{ summary: BackupSummary }>> {
  return (await send('check', source)).json();
}

export async function requestRestore(source: RestoreSource): Promise<AdminResult> {
  return (await send('restore', source)).json();
}

export function saveFile(file: Blob, name: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  // Safari needs the address to stay valid for a moment.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Everyone is signed out by now, so loading the page again leads to the sign-in screen. */
export function goToSignIn(): void {
  window.location.reload();
}
