import { checkDatabase } from '@/lib/registry';

/** Used by the container health check. Keep it free of version or system details. */
export async function GET(): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    await checkDatabase();
    return Response.json({ status: 'ok' }, { headers });
  } catch {
    return Response.json({ status: 'unavailable' }, { status: 503, headers });
  }
}

export const dynamic = 'force-dynamic';
