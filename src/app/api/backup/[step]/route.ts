import { z } from 'zod';
import { getViewer, siteOrigin } from '@/lib/auth';
import { backup, type BackupSource } from '@/lib/backup';
import { passphraseSchema } from '@/lib/passphrase';

const MAX_BYTES = 25 * 1024 * 1024;
const headers = { 'Cache-Control': 'no-store' };

const refuse = (status: number, error: string) => Response.json({ success: false, error }, { status, headers });

interface RouteContext {
  params: Promise<{ step: string }>;
}

/**
 * Backups use a route instead of Server Actions because files are larger than an action
 * accepts. So this has to do what Next.js does for actions: refuse requests from other sites.
 */
export async function POST(request: Request, { params }: RouteContext): Promise<Response> {
  if (request.headers.get('origin') !== siteOrigin()) return refuse(403, 'This request came from another site.');
  const viewer = await getViewer();
  if (!viewer) return refuse(401, 'You’re signed out. Reload the page to sign in.');
  if (!viewer.isAdmin) return new Response(null, { status: 404 });
  // A missing length becomes NaN, which this refuses too.
  const length = Number.parseInt(request.headers.get('content-length') ?? '', 10);
  if (!(length <= MAX_BYTES)) return refuse(413, 'That file is too large to be a backup.');

  const { step } = await params;
  const form = await request.formData();

  if (step === 'create') {
    const passphrase = passphraseSchema.safeParse(form.get('passphrase'));
    if (!passphrase.success) {
      const error = passphrase.error.issues[0]?.message;
      return Response.json({ success: false, field: 'passphrase', error }, { headers });
    }
    const result = await backup.create(viewer, passphrase.data);
    if (!result.success) return Response.json(result, { headers });
    return new Response(new Uint8Array(result.file), {
      headers: { ...headers, 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment' },
    });
  }

  if (step !== 'check' && step !== 'restore') return new Response(null, { status: 404 });
  const source = await readSource(form);
  if (!source) return refuse(400, 'Choose a backup file and enter its passphrase.');
  const result = step === 'check' ? await backup.check(viewer, source) : await backup.restore(viewer, source);
  return Response.json(result, { headers });
}

async function readSource(form: FormData): Promise<BackupSource | null> {
  const copy = z.string().min(1).max(100).safeParse(form.get('copy'));
  if (copy.success) return { kind: 'copy', name: copy.data };
  const file = form.get('file');
  const passphrase = z.string().min(1).max(500).safeParse(form.get('passphrase'));
  if (!(file instanceof Blob) || !passphrase.success) return null;
  return { kind: 'file', file: Buffer.from(await file.arrayBuffer()), passphrase: passphrase.data };
}
