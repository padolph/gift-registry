import { notFound } from 'next/navigation';
import { AccessError } from '@/lib/registry';

/** Shows "not found" when the viewer may not see something, or it doesn't exist. */
export async function orNotFound<T>(result: Promise<T>): Promise<T> {
  try {
    return await result;
  } catch (error) {
    if (error instanceof AccessError) notFound();
    throw error;
  }
}
